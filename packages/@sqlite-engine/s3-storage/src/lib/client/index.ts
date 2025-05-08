import { BucketNotAccessibleError, BucketNotFoundError } from '@/lib/client/lib/bucket';
import { ObjectNotAccessibleError, ObjectNotFoundError } from '@/lib/client/lib/object';
import {
  type Logger,
  Operation,
  type ResourceDescriptor,
  type Trace,
  serializeError,
} from '@sqlite-engine/sdk';
import { AwsClient } from 'aws4fetch';
import { XMLParser } from 'fast-xml-parser';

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
   * S3 instance host.
   */
  host: string;

  /**
   * S3 bucket name.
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
   * S3 bucket name.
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
      const url = new URL(`/${this.bucket}`, this.host);
      await this.aws
        .fetch(url.href, {
          method: 'HEAD',
        })
        .then((res) => {
          if (res.status === 401) throw new BucketNotAccessibleError(this.bucket);
          if (res.status === 404) throw new BucketNotFoundError(this.bucket);

          if (res.status !== 200)
            throw new Error(
              `Error validating bucket access (${res.status} ${res.statusText})`,
            );

          return res;
        });

      this.logger?.info(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] validated access to bucket \`${this.bucket}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
          },
        },
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] error validating access to bucket \`${this.bucket}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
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
    // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: Negligible.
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

        const url = new URL(`/${this.bucket}`, this.host);
        url.search = params.toString();
        const res = await this.aws
          .fetch(url.href)
          .then((res) => {
            if (res.status === 401) throw new BucketNotAccessibleError(this.bucket);
            if (res.status === 404) throw new BucketNotFoundError(this.bucket);

            if (res.status >= 400)
              throw new Error(
                `Error listing objects in bucket \`${this.bucket}\`. (${res.status} ${res.statusText})`,
              );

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

        this.logger?.info(
          `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] listed ${paths.size} objects in bucket \`${this.bucket}\``,
          {
            labels: {
              component_name: S3Client.name,
            },
            metadata: {
              trace_id: trace,
              ...operation.labels,
              s3_host: this.host,
              s3_bucket_name: this.bucket,
            },
          },
        );
      } while (continuationToken);

      this.logger?.info(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] listed a total of ${paths.size} objects in bucket \`${this.bucket}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
          },
        },
      );

      return Array.from(paths);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] error listing objects in bucket \`${this.bucket}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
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
   * @param resource Resource to get the metadata of.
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
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<S3ObjectHeaders> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const path = `${resource.path}/db.sqlite`;

    try {
      const url = new URL(`/${this.bucket}/${path}`, this.host);
      const res = await this.aws
        .fetch(url.href, {
          method: 'HEAD',
        })
        .then((res) => {
          if (res.status === 401) throw new ObjectNotAccessibleError(this.bucket, path);
          if (res.status === 404) throw new ObjectNotFoundError(this.bucket, path);

          if (res.status >= 400)
            throw new Error(
              `Error checking metadata of object \`${path}\` in bucket \`${this.bucket}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        })
        .then((res) => res.headers.toJSON() as unknown as S3ObjectHeaders);

      this.logger?.info(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] retrieved metadata of object \`${path}\` in bucket \`${this.bucket}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
            s3_object_path: path,
          },
        },
      );

      return res;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] error retrieving metadata of object \`${path}\` in bucket \`${this.bucket}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
            s3_object_path: path,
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
   * @param resource Resource to get the contents of.
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving the binary contents of the object.
   *
   * @throws `ObjectNotAccessibleError` if the object is not accessible.
   * @throws `ObjectNotFoundError` if the object does not exist.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly getObject = async (
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<Uint8Array> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const path = `${resource.path}/db.sqlite`;

    try {
      const url = new URL(`/${this.bucket}/${path}`, this.host);
      const res = await this.aws
        .fetch(url.href, {
          method: 'GET',
        })
        .then((res) => {
          if (res.status === 401) throw new ObjectNotAccessibleError(this.bucket, path);
          if (res.status === 404) throw new ObjectNotFoundError(this.bucket, path);

          if (res.status >= 400)
            throw new Error(
              `Error getting object \`${path}\` from bucket \`${this.bucket}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        })
        .then((res) => res.arrayBuffer())
        .then((buffer) => new Uint8Array(buffer));

      this.logger?.info(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] retrieved object \`${path}\` (${res.length} bytes) from bucket \`${this.bucket}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
            s3_object_path: path,
            s3_object_size: res.length.toString(),
          },
        },
      );

      return res;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] error retrieving object \`${path}\` from bucket \`${this.bucket}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
            s3_object_path: path,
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
   * @param resource Resource to put.
   * @param contents Contents of the object.
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving when the object has been put.
   *
   * @throws `ObjectNotAccessibleError` if the object is not accessible.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly putObject = async (
    resource: ResourceDescriptor,
    contents: Uint8Array,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const path = `${resource.path}/db.sqlite`;

    try {
      const url = new URL(`/${this.bucket}/${path}`, this.host);
      await this.aws
        .fetch(url.href, {
          method: 'PUT',
          body: contents,
          headers: {
            'Content-Type': 'application/octet-stream',
          },
        })
        .then((res) => {
          if (res.status === 401) throw new ObjectNotAccessibleError(this.bucket, path);

          if (res.status >= 400)
            throw new Error(
              `Error uploading object \`${path}\` to bucket \`${this.bucket}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        });

      this.logger?.info(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] uploaded object \`${path}\` (${contents.length} bytes) to bucket \`${this.bucket}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
            s3_object_path: path,
          },
        },
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] error uploading object \`${path}\` to bucket \`${this.bucket}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
            s3_object_path: path,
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
   * @param resource Resource to delete.
   * @param opts.operation Operation to associate with the request.
   *
   * @returns Promise resolving when the object has been deleted.
   *
   * @throws `ObjectNotAccessibleError` if the object is not accessible.
   * @throws `Error` if an unknown error occurs.
   */
  public readonly deleteObject = async (
    resource: ResourceDescriptor,
    opts?: { trace?: Trace | null | undefined },
  ): Promise<void> => {
    const trace = opts?.trace ?? crypto.randomUUID();
    const operation = new Operation({ trace });

    const path = `${resource.path}/db.sqlite`;

    try {
      const url = new URL(`/${this.bucket}/${path}`, this.host);
      await this.aws
        .fetch(url.href, {
          method: 'DELETE',
        })
        .then((res) => {
          if (res.status === 401) throw new ObjectNotAccessibleError(this.bucket, path);

          if (res.status >= 400)
            throw new Error(
              `Error deleting object \`${path}\` from bucket \`${this.bucket}\`. (${res.status} ${res.statusText})`,
            );

          return res;
        });

      this.logger?.info(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] deleted object \`${path}\` from bucket \`${this.bucket}\``,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
            s3_object_path: path,
          },
        },
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      this.logger?.error(
        `[${S3Client.name}] [${operation.duration.toFixed(2)}ms] error deleting object \`${path}\` from bucket \`${this.bucket}\`: ${error.message}`,
        {
          labels: {
            component_name: S3Client.name,
          },
          metadata: {
            trace_id: trace,
            ...operation.labels,
            s3_host: this.host,
            s3_bucket_name: this.bucket,
            s3_object_path: path,
            error: JSON.stringify(serializeError(error)),
          },
        },
      );

      throw err;
    }
  };
}
