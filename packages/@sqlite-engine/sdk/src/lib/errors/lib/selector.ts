import type { Selector } from '@/lib/selector';

export class InvalidSelectorError extends Error {
  static override readonly name = 'InvalidSelectorError';

  constructor(selector?: Selector) {
    super(
      `Selector ${selector?.type ? `(${selector.type})` : ''} can not be used for this operation.`,
    );

    this.name = 'InvalidSelectorError';
  }
}

export class InvalidSelectorKeyError extends Error {
  static override readonly name = 'InvalidSelectorKeyError';

  constructor(key: string) {
    super(`Invalid key \`${key}\` provided to Selector.`);
  }
}
