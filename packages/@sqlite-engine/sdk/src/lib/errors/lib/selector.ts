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
