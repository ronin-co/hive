export class FeatureNotImplementedError extends Error {
  static override readonly name = 'FeatureNotImplementedError';

  constructor(msg?: string) {
    super(msg ?? 'Feature has not yet been implemented.');

    this.name = 'FeatureNotImplementedError';
  }
}
