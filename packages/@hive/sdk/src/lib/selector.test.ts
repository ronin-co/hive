import { describe, expect, test } from 'bun:test';
import { InvalidSelectorKeyError } from '@/lib/errors';
import { Selector, type SelectorInput } from '@/lib/selector';

const VALID_KEYS: Array<Selector['key']> = [
  'db:main',
  'db:main/sn:snapshot-1',
  'db:main/br:branch-1',
  'ns:my-namespace',
  'ns:my-namespace/db:main',
  'ns:my-namespace/db:main/sn:snapshot-1',
  'ns:my-namespace/db:main/br:branch-1',
  'ns:my-namespace/ns:child-namespace',
  'ns:my-namespace/ns:child-namespace/db:main',
  'ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1',
  'ns:my-namespace/ns:child-namespace/db:main/br:branch-1',
];

const VALID_INPUTS: Array<SelectorInput> = [
  {
    type: 'database',
    id: 'main',
  },
  {
    type: 'snapshot',
    id: 'snapshot-1',
    parent: 'db:main',
  },
  {
    type: 'branch',
    id: 'branch-1',
    parent: 'db:main',
  },
  {
    type: 'namespace',
    id: 'my-namespace',
  },
  {
    type: 'database',
    id: 'main',
    parent: 'ns:my-namespace',
  },
  {
    type: 'snapshot',
    id: 'snapshot-1',
    parent: 'ns:my-namespace/db:main',
  },
  {
    type: 'branch',
    id: 'branch-1',
    parent: 'ns:my-namespace/db:main',
  },
  {
    type: 'namespace',
    id: 'child-namespace',
    parent: 'ns:my-namespace',
  },
  {
    type: 'database',
    id: 'main',
    parent: 'ns:my-namespace/ns:child-namespace',
  },
  {
    type: 'snapshot',
    id: 'snapshot-1',
    parent: 'ns:my-namespace/ns:child-namespace/db:main',
  },
  {
    type: 'branch',
    id: 'branch-1',
    parent: 'ns:my-namespace/ns:child-namespace/db:main',
  },
];

const INVALID_KEYS: Array<Selector['key']> = [
  'random-string',
  'db:',
  'xx:unknown-type',
  'sn:snapshot-1',
  'br:branch-1',
  'db:main/sn:snapshot-1/br:branch-1',
  'db:main/br:branch-1/sn:snapshot-1',
  'db:main/ns:namespace-1',
  'ns:my-namespace/sn:snapshot-1',
  'ns:my-namespace/br:branch-1',
];

const INVALID_INPUTS: Array<SelectorInput> = [
  {
    type: 'database',
    id: '',
  },
  {
    // @ts-expect-error - Intentionally invalid.
    type: 'unknown-type',
    id: 'string',
  },
  {
    type: 'snapshot',
    id: 'snapshot-1',
  },
  {
    type: 'branch',
    id: 'branch-1',
  },
  {
    type: 'branch',
    id: 'branch-1',
    parent: 'db:main/sn:snapshot-1',
  },
  {
    type: 'snapshot',
    id: 'snapshot-1',
    parent: 'db:main/br:branch-1',
  },
  {
    type: 'snapshot',
    id: 'snapshot-1',
    parent: 'ns:my-namespace',
  },
  {
    type: 'branch',
    id: 'branch-1',
    parent: 'ns:my-namespace',
  },
];

describe('Selector', () => {
  test('constructor(key)', () => {
    for (const key of VALID_KEYS) expect(new Selector(key)).toBeInstanceOf(Selector);
  });

  test('constructor(key (invalid))', () => {
    for (const key of INVALID_KEYS)
      expect(() => new Selector(key)).toThrow(InvalidSelectorKeyError);
  });

  test('constructor(SelectorInput)', () => {
    for (const input of VALID_INPUTS)
      expect(new Selector(input)).toBeInstanceOf(Selector);
  });

  test('constructor(SelectorInput (invalid))', () => {
    for (const input of INVALID_INPUTS)
      expect(() => new Selector(input)).toThrow(InvalidSelectorKeyError);
  });

  test('Selector.key', () => {
    expect(new Selector('db:main').key).toBe('db:main');

    expect(new Selector('db:main/sn:snapshot-1').key).toBe('db:main/sn:snapshot-1');

    expect(new Selector('db:main/br:branch-1').key).toBe('db:main/br:branch-1');

    expect(new Selector('ns:my-namespace').key).toBe('ns:my-namespace');

    expect(new Selector('ns:my-namespace/db:main').key).toBe('ns:my-namespace/db:main');

    expect(new Selector('ns:my-namespace/db:main/sn:snapshot-1').key).toBe(
      'ns:my-namespace/db:main/sn:snapshot-1',
    );

    expect(new Selector('ns:my-namespace/db:main/br:branch-1').key).toBe(
      'ns:my-namespace/db:main/br:branch-1',
    );

    expect(new Selector('ns:my-namespace/ns:child-namespace').key).toBe(
      'ns:my-namespace/ns:child-namespace',
    );

    expect(new Selector('ns:my-namespace/ns:child-namespace/db:main').key).toBe(
      'ns:my-namespace/ns:child-namespace/db:main',
    );

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1').key,
    ).toBe('ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1');

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/br:branch-1').key,
    ).toBe('ns:my-namespace/ns:child-namespace/db:main/br:branch-1');
  });

  test('Selector.id', () => {
    expect(new Selector('db:main').id).toBe('main');

    expect(new Selector('db:main/sn:snapshot-1').id).toBe('snapshot-1');

    expect(new Selector('db:main/br:branch-1').id).toBe('branch-1');

    expect(new Selector('ns:my-namespace').id).toBe('my-namespace');

    expect(new Selector('ns:my-namespace/db:main').id).toBe('main');

    expect(new Selector('ns:my-namespace/db:main/sn:snapshot-1').id).toBe('snapshot-1');

    expect(new Selector('ns:my-namespace/db:main/br:branch-1').id).toBe('branch-1');

    expect(new Selector('ns:my-namespace/ns:child-namespace').id).toBe('child-namespace');

    expect(new Selector('ns:my-namespace/ns:child-namespace/db:main').id).toBe('main');

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1').id,
    ).toBe('snapshot-1');

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/br:branch-1').id,
    ).toBe('branch-1');
  });

  test('Selector.type', () => {
    expect(new Selector('db:main').type).toBe('database');

    expect(new Selector('db:main/sn:snapshot-1').type).toBe('snapshot');

    expect(new Selector('db:main/br:branch-1').type).toBe('branch');

    expect(new Selector('ns:my-namespace').type).toBe('namespace');

    expect(new Selector('ns:my-namespace/db:main').type).toBe('database');

    expect(new Selector('ns:my-namespace/db:main/sn:snapshot-1').type).toBe('snapshot');

    expect(new Selector('ns:my-namespace/db:main/br:branch-1').type).toBe('branch');

    expect(new Selector('ns:my-namespace/ns:child-namespace').type).toBe('namespace');

    expect(new Selector('ns:my-namespace/ns:child-namespace/db:main').type).toBe(
      'database',
    );

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1').type,
    ).toBe('snapshot');

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/br:branch-1').type,
    ).toBe('branch');
  });

  test('Selector.parent', () => {
    expect(new Selector('db:main').parent).toBe(null);

    expect(new Selector('db:main/sn:snapshot-1').parent?.key).toBe('db:main');

    expect(new Selector('db:main/br:branch-1').parent?.key).toBe('db:main');

    expect(new Selector('ns:my-namespace').parent).toBe(null);

    expect(new Selector('ns:my-namespace/db:main').parent?.key).toBe('ns:my-namespace');

    expect(new Selector('ns:my-namespace/db:main/sn:snapshot-1').parent?.key).toBe(
      'ns:my-namespace/db:main',
    );

    expect(new Selector('ns:my-namespace/db:main/br:branch-1').parent?.key).toBe(
      'ns:my-namespace/db:main',
    );

    expect(new Selector('ns:my-namespace/ns:child-namespace').parent?.key).toBe(
      'ns:my-namespace',
    );

    expect(new Selector('ns:my-namespace/ns:child-namespace/db:main').parent?.key).toBe(
      'ns:my-namespace/ns:child-namespace',
    );

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1').parent
        ?.key,
    ).toBe('ns:my-namespace/ns:child-namespace/db:main');

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/br:branch-1').parent?.key,
    ).toBe('ns:my-namespace/ns:child-namespace/db:main');
  });

  test('Selector.name', () => {
    expect(new Selector('db:main').name).toBe('Database `main`');

    expect(new Selector('db:main/sn:snapshot-1').name).toBe(
      'Snapshot `snapshot-1` of Database `main`',
    );

    expect(new Selector('db:main/br:branch-1').name).toBe(
      'Branch `branch-1` of Database `main`',
    );

    expect(new Selector('ns:my-namespace').name).toBe('Namespace `my-namespace`');

    expect(new Selector('ns:my-namespace/db:main').name).toBe(
      'Database `main` of Namespace `my-namespace`',
    );

    expect(new Selector('ns:my-namespace/db:main/sn:snapshot-1').name).toBe(
      'Snapshot `snapshot-1` of Database `main` of Namespace `my-namespace`',
    );

    expect(new Selector('ns:my-namespace/db:main/br:branch-1').name).toBe(
      'Branch `branch-1` of Database `main` of Namespace `my-namespace`',
    );

    expect(new Selector('ns:my-namespace/ns:child-namespace').name).toBe(
      'Namespace `child-namespace` of Namespace `my-namespace`',
    );

    expect(new Selector('ns:my-namespace/ns:child-namespace/db:main').name).toBe(
      'Database `main` of Namespace `child-namespace` of Namespace `my-namespace`',
    );

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1').name,
    ).toBe(
      'Snapshot `snapshot-1` of Database `main` of Namespace `child-namespace` of Namespace `my-namespace`',
    );

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/br:branch-1').name,
    ).toBe(
      'Branch `branch-1` of Database `main` of Namespace `child-namespace` of Namespace `my-namespace`',
    );
  });

  test('Selector.path', () => {
    expect(new Selector('db:main').path).toBe('databases/main');

    expect(new Selector('db:main/sn:snapshot-1').path).toBe(
      'databases/main/snapshots/snapshot-1',
    );

    expect(new Selector('db:main/br:branch-1').path).toBe(
      'databases/main/branches/branch-1',
    );

    expect(new Selector('ns:my-namespace').path).toBe('namespaces/my-namespace');

    expect(new Selector('ns:my-namespace/db:main').path).toBe(
      'namespaces/my-namespace/databases/main',
    );

    expect(new Selector('ns:my-namespace/db:main/sn:snapshot-1').path).toBe(
      'namespaces/my-namespace/databases/main/snapshots/snapshot-1',
    );

    expect(new Selector('ns:my-namespace/db:main/br:branch-1').path).toBe(
      'namespaces/my-namespace/databases/main/branches/branch-1',
    );

    expect(new Selector('ns:my-namespace/ns:child-namespace').path).toBe(
      'namespaces/my-namespace/namespaces/child-namespace',
    );

    expect(new Selector('ns:my-namespace/ns:child-namespace/db:main').path).toBe(
      'namespaces/my-namespace/namespaces/child-namespace/databases/main',
    );

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/sn:snapshot-1').path,
    ).toBe(
      'namespaces/my-namespace/namespaces/child-namespace/databases/main/snapshots/snapshot-1',
    );

    expect(
      new Selector('ns:my-namespace/ns:child-namespace/db:main/br:branch-1').path,
    ).toBe(
      'namespaces/my-namespace/namespaces/child-namespace/databases/main/branches/branch-1',
    );
  });
});
