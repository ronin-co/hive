import type { Statement } from '@/transaction';

export class StatementPreparationError extends Error {
  static override readonly name = 'StatementPreparationError';

  public readonly statement?: Statement;

  constructor(msg: string, statement: Statement) {
    super(msg);

    this.name = 'StatementPreparationError';
    this.statement = statement;
  }
}

export class StatementExecutionError extends Error {
  static override readonly name = 'StatementExecutionError';

  public readonly statement?: Statement;

  constructor(msg: string, statement: Statement) {
    super(msg);

    this.name = 'StatementExecutionError';
    this.statement = statement;
  }
}
