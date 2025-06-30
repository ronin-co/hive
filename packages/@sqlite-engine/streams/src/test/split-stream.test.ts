import { describe, expect, test } from 'bun:test';
import { ByteStream, binaryToByteStream, byteStreamToBinary, splitStream } from '@/index';

describe('splitStream', () => {
  test('splitStream(ByteStream)', async () => {
    const length = 8192 * 1024;
    const input = new Uint8Array(length);

    const stream = binaryToByteStream(input);

    // Split the stream into two.
    const [stream1, stream2] = splitStream(stream);

    // Assert that two `ByteStream`s were returned.
    expect(stream1).toBeInstanceOf(ByteStream);
    expect(stream2).toBeInstanceOf(ByteStream);

    // Assert that both `ByteStream`s have the same length.
    expect(stream1.length).toBe(stream2.length);
    expect(stream1.length).toBe(length);

    // Assert that both `ByteStream`s emit the same data.
    expect(await byteStreamToBinary(stream1)).toEqual(input);
    expect(await byteStreamToBinary(stream2)).toEqual(input);
  });
});
