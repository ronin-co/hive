import type { Selector } from '@/selector';

export class ResourceNotFoundError extends Error {
  static override readonly name = 'ResourceNotFoundError';

  public readonly resource?: Selector;

  constructor(resource?: Selector) {
    super(`${resource?.name ?? 'Resource'} was not found.`);

    this.name = 'ResourceNotFoundError';
    this.resource = resource;
  }
}

export class ResourceExistsError extends Error {
  static override readonly name = 'ResourceExistsError';

  public readonly resource?: Selector;

  constructor(resource?: Selector) {
    super(`${resource?.name ?? 'Resource'} already exists.`);

    this.name = 'ResourceExistsError';
    this.resource = resource;
  }
}

export class ResourceNotAccessibleError extends Error {
  static override readonly name = 'ResourceNotAccessibleError';

  public readonly resource?: Selector;

  constructor(resource?: Selector) {
    super(`${resource?.name ?? 'Resource'} is not accessible.`);

    this.name = 'ResourceNotAccessibleError';
    this.resource = resource;
  }
}

export class ResourceNotInitializedError extends Error {
  static override readonly name = 'ResourceNotInitializedError';

  public readonly resource?: Selector;

  constructor(resource?: Selector) {
    super(
      `${resource?.name ?? 'Resource'} is not initialized. Initialize it by passing it to either \`hive.create()\` or \`hive.get()\`.`,
    );

    this.name = 'ResourceNotInitializedError';
    this.resource = resource;
  }
}
