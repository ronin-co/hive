export class ObjectNotFoundError extends Error {
  constructor(bucket: string, path: string) {
    super(`Object \`${path}\` was not found in bucket \`${bucket}\``);
  }
}

export class ObjectNotAccessibleError extends Error {
  constructor(bucket: string, path: string) {
    super(`Unable to access object \`${path}\` in bucket \`${bucket}\``);
  }
}
