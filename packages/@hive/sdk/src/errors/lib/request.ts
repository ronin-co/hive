export class BadRequestError extends Error {
  static override readonly name = 'BadRequestError';

  constructor(msg: string) {
    super(msg ?? 'Bad Request.');

    this.name = 'BadRequestError';
  }
}
