import { expect, test } from 'bun:test';
import type { QueryResult } from './query';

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

test('QueryResult<[Account]>', () => {
  type Result = QueryResult<[Account]>;

  const res: Result = [
    {
      statement: 'SELECT * FROM accounts',
      rows: [
        { id: 1, name: 'John' },
        { id: 2, name: 'Jane' },
      ],
    },
  ];

  expect(res[0]!.rows[0]!.name).toBe('John');
});

test('QueryResult<[Account, Product]>', () => {
  type Result = QueryResult<[Account, Product]>;

  const res: Result = [
    {
      statement: 'SELECT * FROM accounts',
      rows: [
        { id: 1, name: 'John' },
        { id: 2, name: 'Jane' },
      ],
    },
    {
      statement: 'SELECT * FROM products',
      rows: [
        { id: 1, title: 'Widget', price: 9.99 },
        { id: 2, title: 'Gadget', price: 19.99 },
      ],
    },
  ];

  expect(res[0]!.rows[0]!.name).toBe('John');
});
