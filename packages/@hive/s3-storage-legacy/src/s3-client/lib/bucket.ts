export class BucketNotFoundError extends Error {
  constructor(host: string) {
    super(`Bucket \`${host}\` was not found`);
  }
}

export class BucketNotAccessibleError extends Error {
  constructor(host: string) {
    super(`Unable to access bucket \`${host}\``);
  }
}
