export type ObjectSelector = {
  bucket: string;
  key: string;
};

export class ObjectNotFoundError extends Error {
  constructor(host: string, path: string) {
    super(`Object \`${path}\` was not found in bucket \`${host}\``);
  }
}

export class ObjectNotAccessibleError extends Error {
  constructor(host: string, path: string) {
    super(`Unable to access object \`${path}\` in bucket \`${host}\``);
  }
}
