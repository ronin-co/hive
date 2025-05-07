export class MissingCredentialsError extends Error {
  static override readonly name = 'MissingCredentialsError';

  constructor(msg?: string) {
    super(msg ?? 'Credentials are required to access the requested Resource.');

    this.name = 'MissingCredentialsError';
  }
}

export class InvalidCredentialsError extends Error {
  static override readonly name = 'InvalidCredentialsError';

  constructor(msg?: string) {
    super(msg ?? 'Provided credentials do not have access to the requested resource.');

    this.name = 'InvalidCredentialsError';
  }
}

export class ExpiredCredentialsError extends Error {
  static override readonly name = 'ExpiredCredentialsError';

  constructor(msg?: string) {
    super(msg ?? 'Provided credentials have expired.');

    this.name = 'ExpiredCredentialsError';
  }
}
