export class NetworkError extends Error {
  static override readonly name = 'NetworkError';

  constructor(msg?: string) {
    super(msg ?? 'An unknown network error occurred.');

    this.name = 'NetworkError';
  }
}

export class RequestError extends Error {
  static override readonly name = 'RequestError';

  public readonly status: number;
  public readonly statusText: string;

  constructor(msg: string, status: { status: number; statusText: string }) {
    super(msg ?? 'An unknown network error occurred.');

    this.status = status.status;
    this.statusText = status.statusText;

    this.name = 'RequestError';
  }
}
