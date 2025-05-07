export class InvalidBinaryContentsError extends Error {
  static override readonly name = 'InvalidBinaryContentsError';

  constructor(msg?: string) {
    super(msg ?? 'Invalid binary contents provided.');

    this.name = 'InvalidBinaryContentsError';
  }
}
