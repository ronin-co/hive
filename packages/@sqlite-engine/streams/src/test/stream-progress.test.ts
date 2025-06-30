import { describe, expect, test } from 'bun:test';
import { binaryToByteStream, byteStreamToBinary, trackProgress } from '@/index';

describe('trackProgress', () => {
  test('trackProgress(ByteStream, { progress, done })', async () => {
    const length = 8192 * 1024;
    const input = new Uint8Array(length);

    const events = new Map<'progress' | 'done', Array<unknown>>([
      ['progress', []],
      ['done', []],
    ]);

    const stream = trackProgress(binaryToByteStream(input), {
      progress: (progress) => events.get('progress')!.push(progress),
      done: (done) => events.get('done')!.push(done),
    });

    // Consume the BinaryStream.
    await byteStreamToBinary(stream);

    // Assert that the expected 'progress' events were emitted.
    expect(events.get('progress')).toHaveLength(5);
    for (const event of events.get('progress')!) {
      expect(event).toEqual({
        processed: expect.any(Number),
        total: expect.any(Number),
        percent: expect.any(Number),
        duration: expect.any(Number),
        eta: expect.any(Number),
      });
    }

    // Assert that the expected 'done' event was emitted.
    expect(events.get('done')).toHaveLength(1);
    expect(events.get('done')![0]).toEqual({
      total: expect.any(Number),
      duration: expect.any(Number),
    });
  });

  test('trackProgress(ByteStream (empty), { progress, done })', async () => {
    const length = 0;
    const input = new Uint8Array(length);

    const events = new Map<'progress' | 'done', Array<unknown>>([
      ['progress', []],
      ['done', []],
    ]);

    const stream = trackProgress(binaryToByteStream(input), {
      progress: (progress) => events.get('progress')!.push(progress),
      done: (done) => events.get('done')!.push(done),
    });

    // Consume the BinaryStream.
    await byteStreamToBinary(stream);

    // Assert that the expected 'progress' events were emitted.
    expect(events.get('progress')).toHaveLength(0);
    for (const event of events.get('progress')!) {
      expect(event).toEqual({
        processed: expect.any(Number),
        total: expect.any(Number),
        percent: expect.any(Number),
        duration: expect.any(Number),
        eta: expect.any(Number),
      });
    }

    // Assert that the expected 'done' event was emitted.
    expect(events.get('done')).toHaveLength(1);
    expect(events.get('done')![0]).toEqual({
      total: expect.any(Number),
      duration: expect.any(Number),
    });
  });
});
