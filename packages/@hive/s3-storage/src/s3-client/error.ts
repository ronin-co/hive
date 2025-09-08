export interface S3ErrorOptions {
  /**
   * Raw response body as returned by S3.
   */
  raw: string;

  /**
   * HTTP status code of the response returned by S3.
   */
  status: number;

  /**
   * HTTP status text of the response returned by S3.
   */
  statusText: string;
}

export class S3Error extends Error {
  public readonly name = 'S3Error';

  /**
   * Raw response body as returned by S3.
   */
  public readonly raw: string;

  /**
   * HTTP status code of the response returned by S3.
   */
  public readonly status: number;

  /**
   * HTTP status text of the response returned by S3.
   */
  public readonly statusText: string;

  constructor(message: string, options: S3ErrorOptions) {
    super(message);

    this.raw = options.raw;
    this.status = options.status;
    this.statusText = options.statusText;
  }
}

export class BucketNotFoundError extends S3Error {
  public static readonly name = 'BucketNotFoundError';

  /**
   * Hostname of the S3 instance.
   */
  public readonly host: string;

  /**
   * Name of the S3 bucket.
   */
  public readonly bucket: string;

  constructor(host: string, options: S3ErrorOptions & { host: string; bucket: string }) {
    super(`Bucket \`${host}\` was not found`, options);

    this.host = options.host;
    this.bucket = options.bucket;
  }
}

export class BucketNotAccessibleError extends S3Error {
  public static readonly name = 'BucketNotAccessibleError';

  /**
   * Hostname of the S3 instance.
   */
  public readonly host: string;

  /**
   * Name of the S3 bucket.
   */
  public readonly bucket: string;

  constructor(host: string, options: S3ErrorOptions & { host: string; bucket: string }) {
    super(`Unable to access bucket \`${host}\``, options);

    this.host = options.host;
    this.bucket = options.bucket;
  }
}

export class ObjectNotFoundError extends S3Error {
  public static readonly name = 'ObjectNotFoundError';

  /**
   * Hostname of the S3 instance.
   */
  public readonly host: string;

  /**
   * Name of the S3 bucket.
   */
  public readonly bucket: string;

  /**
   * Path of the S3 object.
   */
  public readonly path: string;

  constructor(
    host: string,
    path: string,
    options: S3ErrorOptions & { host: string; bucket: string; path: string },
  ) {
    super(`Object \`${path}\` was not found in bucket \`${host}\``, options);

    this.host = options.host;
    this.bucket = options.bucket;
    this.path = path;
  }
}

export class ObjectNotAccessibleError extends S3Error {
  public static readonly name = 'ObjectNotAccessibleError';

  /**
   * Hostname of the S3 instance.
   */
  public readonly host: string;

  /**
   * Name of the S3 bucket.
   */
  public readonly bucket: string;

  /**
   * Path of the S3 object.
   */
  public readonly path: string;

  constructor(
    host: string,
    path: string,
    options: S3ErrorOptions & { host: string; bucket: string; path: string },
  ) {
    super(`Unable to access object \`${path}\` in bucket \`${host}\``, options);

    this.host = options.host;
    this.bucket = options.bucket;
    this.path = path;
  }
}
