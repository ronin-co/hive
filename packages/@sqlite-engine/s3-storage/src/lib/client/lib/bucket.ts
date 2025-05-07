export class BucketNotFoundError extends Error {
  constructor(bucket: string) {
    super(`Bucket \`${bucket}\` was not found`);
  }
}

export class BucketNotAccessibleError extends Error {
  constructor(bucket: string) {
    super(`Unable to access bucket \`${bucket}\``);
  }
}
