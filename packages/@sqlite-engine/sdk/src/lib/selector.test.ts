import { describe, expect, test } from 'bun:test';
import { Selector } from '@/lib/selector';

const a = new Selector({
  type: 'database',
  id: crypto.randomUUID(),
});

const b = new Selector({
  type: 'branch',
  id: crypto.randomUUID(),
  parent: a,
});

const c = new Selector({
  type: 'snapshot',
  id: crypto.randomUUID(),
  parent: b,
});

describe('Selector', () => {
  test('.toJSON()', () => {
    expect(a.toJSON()).toEqual({
      type: 'database',
      id: a.id,
      parent: null,
    });

    expect(b.toJSON()).toEqual({
      type: 'branch',
      id: b.id,
      parent: a.toJSON(),
    });

    expect(c.toJSON()).toEqual({
      type: 'snapshot',
      id: c.id,
      parent: b.toJSON(),
    });
  });

  test('.key', () => {
    expect(a.key).toEqual(`db:${a.id}`);

    expect(b.key).toEqual(`db:${a.id}/br:${b.id}`);

    expect(c.key).toEqual(`db:${a.id}/br:${b.id}/sn:${c.id}`);
  });

  test('.fromKey()', () => {
    expect(Selector.fromKey(a.key).toJSON()).toEqual(a.toJSON());

    expect(Selector.fromKey(b.key).toJSON()).toEqual(b.toJSON());

    expect(Selector.fromKey(c.key).toJSON()).toEqual(c.toJSON());
  });

  test('.path', () => {
    expect(a.path).toEqual(`databases/${a.id}`);

    expect(b.path).toEqual(`databases/${a.id}/branches/${b.id}`);

    expect(c.path).toEqual(`databases/${a.id}/branches/${b.id}/snapshots/${c.id}`);
  });
});
