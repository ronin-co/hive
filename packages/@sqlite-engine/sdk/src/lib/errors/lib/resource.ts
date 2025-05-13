import type { ResourceDescriptor } from '@/lib/descriptor';

export class ResourceNotFoundError extends Error {
  static override readonly name = 'ResourceNotFoundError';

  constructor(resource?: ResourceDescriptor) {
    super(`${resource?.name ?? 'Resource'} was not found.`);

    this.name = 'ResourceNotFoundError';
  }
}

export class ResourceExistsError extends Error {
  static override readonly name = 'ResourceExistsError';

  constructor(resource?: ResourceDescriptor) {
    super(`${resource?.name ?? 'Resource'} already exists.`);

    this.name = 'ResourceExistsError';
  }
}
