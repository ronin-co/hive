import { describe, expect, test } from 'bun:test';
import { ByteStream, byteStreamToBinary } from '@/index';

describe('byteStreamToBinary', () => {
  test('byteStreamToBinary(ByteStream)', async () => {
    const length = 8192;
    const input = new Blob([new Uint8Array(length)]).stream();

    const stream = new ByteStream(input, { length });

    const res = await byteStreamToBinary(stream);

    // Assert that the result is a `Uint8Array`.
    expect(res).toBeInstanceOf(Uint8Array);

    // Assert that the length of the `Uint8Array` matches the length of the stream.
    expect(res.length).toBe(length);
  });

  test('byteStreamToBinary(ByteStream (empty))', async () => {
    const length = 0;
    const input = new Blob([new Uint8Array(length)]).stream();

    const stream = new ByteStream(input, { length });

    const res = await byteStreamToBinary(stream);

    // Assert that the result is a `Uint8Array`.
    expect(res).toBeInstanceOf(Uint8Array);

    // Assert that the length of the `Uint8Array` matches the length of the stream.
    expect(res.length).toBe(length);
  });
});
