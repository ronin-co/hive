export class NetworkError extends Error {
  static override readonly name = 'NetworkError';

  constructor(msg?: string) {
    super(msg ?? 'An unknown network error occurred.');

    this.name = 'NetworkError';
  }
}
