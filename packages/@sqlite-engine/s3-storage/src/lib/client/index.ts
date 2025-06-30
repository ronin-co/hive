import { type Logger, Operation, serializeError, type Trace } from '@sqlite-engine/sdk';
import { formatBytes, formatDuration } from '@sqlite-engine/sdk/format';
import { ByteStream, trackProgress } from '@sqlite-engine/streams';
import { AwsClient } from 'aws4fetch';
import { XMLParser } from 'fast-xml-parser';
import { BucketNotAccessibleError, BucketNotFoundError } from '@/lib/client/lib/bucket';
import {
  ObjectNotAccessibleError,
  ObjectNotFoundError,
  type ObjectSelector,
} from '@/lib/client/lib/object';

export * from '@/lib/client/lib/bucket';
export * from '@/lib/client/lib/object';

interface S3Object {
  Key: string;
  Generation: number;
  MetaGeneration: number;
  LastModified: string;
  ETag: string;
  Size: number;
}

interface S3ObjectHeaders {
  expires: string;
  date: string;
  etag: string;
  'content-type': string;
  'content-ranges': 'bytes';
  'content-length': string;
  'x-amz-checksum-crc32': string;
}

interface S3CommonPrefix {
  Prefix: string;
}

interface S3ListObjectsResponse {
  ListBucketResult: {
    Name: string;
    Prefix: string;
    KeyCount: number;
    IsTruncated: boolean;
    NextContinuationToken?: string;
    Contents?: S3Object | Array<S3Object>;
    CommonPrefixes?: S3CommonPrefix | Array<S3CommonPrefix>;
  };
}

export type S3ClientConfig = {
  /**
   * S3 instance host, should contain the bucket name.
   *
   * @example ```
   * new S3Client({
   *   // AWS S3
   *   host: 'https://my-bucket.s3.us-east-1.amazonaws.com',
   *   bucket: 'my-bucket',
   * })
   * ```
   *
   * @example ```
   * new S3Client({
   *   // Google Cloud Storage
   *   host: 'https://storage.googleapis.com/my-bucket',
   *   bucket: 'my-bucket',
   * })
   * ```
   *
   * @example ```
   * new S3Client({
   *   // Cloudflare R2
   *   host: 'https://my-account.r2.cloudflarestorage.com',
   *   bucket: 'my-bucket',
   * })
   * ```
   */
  host: string;

  /**
   * S3 bucket name, serves as a default bucket for all operations.
   *
   * @example `my-bucket`
   */
  bucket: string;

  /**
   * Access key ID for the S3 bucket.
   */
  accessKeyId: string;

  /**
   * Secret access key for the S3 bucket.
   */
  secretAccessKey: string;

  /**
   * `Logger` instance to use for logging.
   */
  logger?: Logger | null | undefined;
};

export class S3Client {
  public static readonly name = 's3-client';

  /**
   * Internal `AwsClient` instance used to sign requests.
   */
  private readonly aws: AwsClient;

  /**
   * S3 instance host.
   */
  public readonly host: string;

  /**
   * S3 bucket name, serving as a default bucket for all operations.
   */
  public readonly bucket: string;

  /**
   * `Logger` instance to use for logging.
   */
  private readonly logger: Logger | null = null;

  constructor(config: S3ClientConfig) {
    this.aws = new AwsClient({
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      service: 's3',
    });

    this.host = config.host;
    this.bucket = config.bucket;

    this.logger = config.logger ?? null;
  }

  /**
   * Send a `HEAD` request to the configured bucket to verify that it exists
   * and that it is accessible.
   *
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving when the bucket access has been validated.
   *
   * @throws `BucketNotAccessibleError` if the bucket is not accessible.
   * @throws `BucketNotFoundError` if the bucket does not exist.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly headBucket = async (opts?: {
    trace?: Trace | null | undefined;
  }): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    try {
      await this.aws
        .fetch(this.host, {
          method: 'HEAD',
        })
        .then((res) => {
          if (res.status === 401 || res.status === 403)
            throw new BucketNotAccessibleError(this.host);

          if (res.status === 404) throw new BucketNotFoundError(this.host);

          if (res.status !== 200)
            throw new Error(
              `Error validating bucket access (${res.status} ${res.statusText})`,
            );

          return res;
        });

      this.logger?.info(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] validated access to bucket \`${this.host}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
          },
        },
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] error validating access to bucket \`${this.host}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      throw err;
    }
  };

  /**
   * Lists all objects in a bucket.
   *
   * Recursively paginates through the bucket until all objects have
   * been retrieved.
   *
   * @param prefix Optional prefix to filter objects by.
   * @param delimiter Optional delimiter to group objects by.
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving an array of paths of found objects.
   *
   * @throws `BucketNotAccessibleError` if the bucket is not accessible.
   * @throws `BucketNotFoundError` if the bucket does not exist.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly listObjects = async (
    prefix: string | null,
    delimiter: string | null,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Array<string>> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    try {
      const paths = new Set<string>();

      const params = new URLSearchParams();
      params.set('list-type', '2');
      if (prefix) params.set('prefix', prefix);
      if (delimiter) params.set('delimiter', delimiter);

      let continuationToken: string | null = null;

      do {
        if (continuationToken) {
          params.set('continuation-token', continuationToken);
        } else {
          params.delete('continuation-token');
        }

        const url = new URL(this.host);
        url.search = params.toString();

        const res = await this.aws
          .fetch(`${this.host}?${params.toString()}`)
          .then((res) => {
            if (res.status === 401 || res.status === 403)
              throw new BucketNotAccessibleError(this.host);

            if (res.status === 404) throw new BucketNotFoundError(this.host);

            if (res.status >= 400)
              throw new Error(`Error listing objects. (${res.status} ${res.statusText})`);

            return res;
          })
          .then((res) => res.text())
          .then((text) => new XMLParser().parse(text) as S3ListObjectsResponse);

        // If there is a continuation token, store it. If the end is reached,
        // set the continuation token to `null` to break the pagination loop.
        continuationToken = res.ListBucketResult.NextContinuationToken?.[0] ?? null;

        if (res.ListBucketResult.Contents) {
          for (const content of Array.isArray(res.ListBucketResult.Contents)
            ? res.ListBucketResult.Contents
            : [res.ListBucketResult.Contents]) {
            paths.add(content.Key);
          }
        }

        if (res.ListBucketResult.CommonPrefixes) {
          for (const prefix of Array.isArray(res.ListBucketResult.CommonPrefixes)
            ? res.ListBucketResult.CommonPrefixes
            : [res.ListBucketResult.CommonPrefixes]) {
            paths.add(prefix.Prefix);
          }
        }

        this.logger?.debug(
          `[${S3Client.name}] [${formatDuration(operation.duration)}] listed ${paths.size} (prefix: \`${prefix}\`, delimiter: \`${delimiter}\`) objects`,
          {
            labels: {
              component_name: S3Client.name,
            },
            metadata: {
              trace_id: trace,
              s3_host: this.host,
            },
          },
        );
      } while (continuationToken);

      this.logger?.info(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] listed ${paths.size} total (prefix: \`${prefix}\`, delimiter: \`${delimiter}\`) objects`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
          },
        },
      );

      return Array.from(paths);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] error listing objects: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      throw err;
    }
  };

  /**
   * Get the metadata of a specific object.
   *
   * @param selector Object selector.
   * @param opts.operation Operation to associate with the request.
   *
   * If `opts.expected` is set to `false` (default is `true`), the object will
   * not be expected to exist and no error will be thrown if it does not.
   *
   * @returns Promise resolving the metadata of the object.
   *
   * @throws `ObjectNotAccessibleError` if the object is not accessible.
   * @throws `ObjectNotFoundError` if the object does not exist.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly headObject = async (
    selector: Omit<ObjectSelector, 'bucket'> & { bucket?: string | null | undefined },
    opts?: { trace?: Trace | null | undefined },
  ): Promise<S3ObjectHeaders> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    selector.bucket = selector.bucket ?? this.bucket;

    try {
      const res = await this.aws
        .fetch(`${this.host}/${selector.key}`, {
          method: 'HEAD',
        })
        .then((res) => {
          if (res.status === 401 || res.status === 403)
            throw new ObjectNotAccessibleError(this.host, selector.key);

          if (res.status === 404) throw new ObjectNotFoundError(this.host, selector.key);

          if (res.status >= 400)
            throw new Error(
              `Error checking metadata of object \`${selector.key}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        })
        .then((res) => res.headers.toJSON() as unknown as S3ObjectHeaders);

      this.logger?.info(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] retrieved metadata of object \`${selector.key}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_bucket: selector.bucket,
            s3_object: selector.key,
          },
        },
      );

      return res;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] error retrieving metadata of object \`${selector.key}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_bucket: selector.bucket,
            s3_object: selector.key,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      throw err;
    }
  };

  /**
   * Get the binary contents of a specific object.
   *
   * @param selector Object selector.
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving the binary contents of the object.
   *
   * @throws `ObjectNotAccessibleError` if the object is not accessible.
   * @throws `ObjectNotFoundError` if the object does not exist.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly getObject = async (
    selector: Omit<ObjectSelector, 'bucket'> & { bucket?: string | null | undefined },
    opts?: { trace?: Trace | null | undefined },
  ): Promise<ByteStream> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    selector.bucket = selector.bucket ?? this.bucket;

    try {
      const res = await this.aws
        .fetch(`${this.host}/${selector.key}`, {
          method: 'GET',
        })
        .then((res) => {
          if (res.status === 401 || res.status === 403)
            throw new ObjectNotAccessibleError(this.host, selector.key);

          if (res.status === 404) throw new ObjectNotFoundError(this.host, selector.key);

          if (res.status >= 400)
            throw new Error(
              `Error getting object \`${selector.key}\` from bucket \`${selector.bucket}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        })
        .then((res) => {
          const length = Number(res.headers.get('content-length') ?? Number.NaN);

          if (Number.isNaN(length))
            throw new Error('Unable to read `Content-Length` header');

          return new ByteStream(res.body!, { length });
        });

      this.logger?.info(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] retrieved object \`${selector.key}\` (${formatBytes(res.length)}) from bucket \`${selector.bucket}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_bucket: selector.bucket,
            s3_object: selector.key,
            s3_object_size: res.length.toString(),
          },
        },
      );

      return res;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] error retrieving object \`${selector.key}\` from bucket \`${selector.bucket}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_bucket: selector.bucket,
            s3_object: selector.key,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      throw err;
    }
  };

  /**
   * Put a specific object.
   *
   * @param selector Object selector.
   * @param contents Contents of the object.
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving when the object has been put.
   *
   * @throws `ObjectNotAccessibleError` if the object is not accessible.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly putObject = async (
    selector: Omit<ObjectSelector, 'bucket'> & { bucket?: string | null | undefined },
    contents: ByteStream,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    selector.bucket = selector.bucket ?? this.bucket;

    const stream = trackProgress(contents, {
      progress: ({ processed, total, percent, duration, eta }) => {
        this.logger?.info(
          `[${S3Client.name}] [${formatDuration(duration)}] uploaded ${formatBytes(processed)}/${formatBytes(total)} to s3 (${percent.toFixed(2)}%${eta ? `, ${formatDuration(eta)} remaining` : ''})`,
          {
            labels: {
              component_name: S3Client.name,
            },
            metadata: {
              trace_id: trace,
              s3_host: this.host,
              s3_bucket: selector.bucket!,
              s3_object: selector.key,
              s3_object_size: total.toString(),
            },
          },
        );
      },
    });

    try {
      await this.aws
        .fetch(`${this.host}/${selector.key}`, {
          method: 'PUT',
          body: stream.stream,
          headers: {
            'Content-Type': 'application/octet-stream',
          },
        })
        .then((res) => {
          if (res.status === 401 || res.status === 403)
            throw new ObjectNotAccessibleError(this.host, selector.key);

          if (res.status >= 400)
            throw new Error(
              `Error uploading object \`${selector.key}\` to bucket \`${selector.bucket}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        });

      this.logger?.info(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] uploaded object \`${selector.key}\` (${formatBytes(contents.length)}) to bucket \`${selector.bucket}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_bucket: selector.bucket,
            s3_object: selector.key,
            s3_object_size: contents.length.toString(),
          },
        },
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] error uploading object \`${selector.key}\` to bucket \`${selector.bucket}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_bucket: selector.bucket,
            s3_object: selector.key,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      throw err;
    }
  };

  /**
   * Copy a specific object from one location to another.
   *
   * @param source Source object selector.
   * @param target Target object selector.
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving when the object has been copied.
   *
   * @throws `ObjectNotAccessibleError` if the object is not accessible.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly copyObject = async (
    source: Omit<ObjectSelector, 'bucket'> & { bucket?: string | null | undefined },
    target: Omit<ObjectSelector, 'bucket'> & { bucket?: string | null | undefined },
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    source.bucket = source.bucket ?? this.bucket;
    target.bucket = target.bucket ?? this.bucket;

    try {
      await this.aws
        .fetch(`${this.host}/${target.key}`, {
          method: 'PUT',
          headers: {
            'x-amz-copy-source': `/${source.bucket}/${source.key}`,
          },
        })
        .then((res) => {
          if (res.status === 401 || res.status === 403)
            throw new ObjectNotAccessibleError(this.host, source.key);

          if (res.status === 404) throw new ObjectNotFoundError(this.host, source.key);

          if (res.status >= 400)
            throw new Error(
              `Error copying object \`${source.bucket}/${source.key}\` to \`${target.bucket}/${target.key}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        });

      this.logger?.info(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] copied object \`${source.bucket}/${source.key}\` to \`${target.bucket}/${target.key}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_source_bucket: source.bucket,
            s3_source_object: source.key,
            s3_target_bucket: target.bucket,
            s3_target_object: target.key,
          },
        },
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] error copying object \`${source.bucket}/${source.key}\` to \`${target.bucket}/${target.key}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_source_bucket: source.bucket,
            s3_source_object: source.key,
            s3_target_bucket: target.bucket,
            s3_target_object: target.key,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      throw err;
    }
  };

  /**
   * Delete a specific object.
   *
   * @param selector Object selector.
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving when the object has been deleted.
   *
   * @throws `ObjectNotAccessibleError` if the object is not accessible.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly deleteObject = async (
    selector: Omit<ObjectSelector, 'bucket'> & { bucket?: string | null | undefined },
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    selector.bucket = selector.bucket ?? this.bucket;

    try {
      await this.aws
        .fetch(`${this.host}/${selector.key}`, {
          method: 'DELETE',
        })
        .then((res) => {
          if (res.status === 401 || res.status === 403)
            throw new ObjectNotAccessibleError(this.host, selector.key);

          if (res.status >= 400)
            throw new Error(
              `Error deleting object \`${selector.bucket}/${selector.key}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        });

      this.logger?.info(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] deleted object \`${selector.bucket}/${selector.key}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_bucket: selector.bucket,
            s3_object: selector.key,
          },
        },
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${formatDuration(operation.duration)}] error deleting object \`${selector.bucket}/${selector.key}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            s3_host: this.host,
            s3_bucket: selector.bucket,
            s3_object: selector.key,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      throw err;
    }
  };
}
