import { describe, expect, test } from 'bun:test';
import { ByteStream } from '@/index';

describe('ByteStream', () => {
  test('new ByteStream(ReadableStream, { length })', async () => {
    const length = 8192;
    const input = new Response(new Uint8Array(length)).body!;

    const stream = new ByteStream(input, { length });

    // Assert that `ByteStream.stream` matches the input.
    expect(stream.stream).toBe(input);

    // Assert that the `ByteStream` has the correct length.
    expect(stream.length).toBe(length);

    // Assert that the `ByteStream` emits the correct chunks.
    const reader = stream.stream.getReader();
    const chunks = new Array<Uint8Array>();

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
    }

    // Assert that the expected number of chunks were emitted.
    expect(chunks.length).toBe(1);

    // Assert that the total number of bytes emitted is equal to the length of the stream.
    expect(chunks.reduce((acc, chunk) => acc + chunk.length, 0)).toBe(length);
  });

  test('new ByteStream(ReadableStream (empty), { length })', async () => {
    const length = 0;
    const input = new Response(new Uint8Array(length)).body!;

    const stream = new ByteStream(input, { length });

    // Assert that `ByteStream.stream` matches the input.
    expect(stream.stream).toBe(input);

    // Assert that the `ByteStream` has the correct length.
    expect(stream.length).toBe(length);

    // Assert that the `ByteStream` emits the correct chunks.
    const reader = stream.stream.getReader();
    const chunks = new Array<Uint8Array>();

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
    }

    // Assert that the expected number of chunks were emitted.
    expect(chunks.length).toBe(0);

    // Assert that the total number of bytes emitted is equal to the length of the stream.
    expect(chunks.reduce((acc, chunk) => acc + chunk.length, 0)).toBe(length);
  });
});
