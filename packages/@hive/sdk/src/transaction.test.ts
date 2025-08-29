import { expect, test } from 'bun:test';
import type { TransactionResult } from './transaction';

// Example `Account` type.
type Account = {
  id: number;
  name: string;
};

// Example `Product` type.
type Product = {
  id: number;
  title: string;
  price: number;
};

test('TransactionResult<[Account]>', () => {
  type Result = TransactionResult<[Account]>;

  const res: Result = [
    {
      statement: {
        sql: 'SELECT * FROM accounts',
        params: null,
        method: 'all',
      },
      rows: [
        { id: 1, name: 'John' },
        { id: 2, name: 'Jane' },
      ],
    },
  ];

  expect(res[0]!.rows[0]!.name).toBe('John');
});

test('TransactionResult<[Account, Product]>', () => {
  type Result = TransactionResult<[Account, Product]>;

  const res: Result = [
    {
      statement: {
        sql: 'SELECT * FROM accounts',
        params: null,
        method: 'all',
      },
      rows: [
        { id: 1, name: 'John' },
        { id: 2, name: 'Jane' },
      ],
    },
    {
      statement: {
        sql: 'SELECT * FROM products',
        params: null,
        method: 'all',
      },
      rows: [
        { id: 1, title: 'Widget', price: 9.99 },
        { id: 2, title: 'Gadget', price: 19.99 },
      ],
    },
  ];

  expect(res[0]!.rows[0]!.name).toBe('John');
});
