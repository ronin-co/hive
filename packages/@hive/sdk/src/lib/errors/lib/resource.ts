import type { Selector } from '@/lib/selector';

export class ResourceNotFoundError extends Error {
  static override readonly name = 'ResourceNotFoundError';

  constructor(resource?: Selector) {
    super(`${resource?.name ?? 'Resource'} was not found.`);

    this.name = 'ResourceNotFoundError';
  }
}

export class ResourceExistsError extends Error {
  static override readonly name = 'ResourceExistsError';

  constructor(resource?: Selector) {
    super(`${resource?.name ?? 'Resource'} already exists.`);

    this.name = 'ResourceExistsError';
  }
}

export class ResourceNotAccessibleError extends Error {
  static override readonly name = 'ResourceNotAccessibleError';

  constructor(resource?: Selector) {
    super(`${resource?.name ?? 'Resource'} is not accessible.`);

    this.name = 'ResourceNotAccessibleError';
  }
}
