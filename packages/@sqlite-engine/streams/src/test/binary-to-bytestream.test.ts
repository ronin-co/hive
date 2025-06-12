import { describe, expect, test } from 'bun:test';
import { ByteStream, binaryToByteStream, byteStreamToBinary } from '@/index';

describe('binaryToByteStream', () => {
  test('binaryToByteStream(Uint8Array)', async () => {
    const length = 8192;
    const input = new Uint8Array(length);

    const stream = binaryToByteStream(input);

    // Assert that the result is a `ByteStream`.
    expect(stream).toBeInstanceOf(ByteStream);

    // Assert that the `ByteStream.stream` is a `ReadableStream`.
    expect(stream.stream).toBeInstanceOf(ReadableStream);

    // Assert that the `ByteStream.length` matches the length of the input.
    expect(stream.length).toBe(length);

    const res = await byteStreamToBinary(stream);

    // Assert that the result is a `Uint8Array`.
    expect(res).toBeInstanceOf(Uint8Array);

    // Assert that the length of the `Uint8Array` matches the length of the stream.
    expect(res.length).toBe(length);
  });

  test('binaryToByteStream(Uint8Array (empty))', async () => {
    const length = 0;
    const input = new Uint8Array(length);

    const stream = binaryToByteStream(input);

    // Assert that the result is a `ByteStream`.
    expect(stream).toBeInstanceOf(ByteStream);

    // Assert that the `ByteStream.stream` is a `ReadableStream`.
    expect(stream.stream).toBeInstanceOf(ReadableStream);

    // Assert that the `ByteStream.length` matches the length of the input.
    expect(stream.length).toBe(length);

    const res = await byteStreamToBinary(stream);

    // Assert that the result is a `Uint8Array`.
    expect(res).toBeInstanceOf(Uint8Array);

    // Assert that the length of the `Uint8Array` matches the length of the stream.
    expect(res.length).toBe(length);
  });
});
