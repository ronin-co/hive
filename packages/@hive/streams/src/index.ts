/**
 * Simple wrapper around a `ReadableStream` that contains the total length of
 * the streamed binary data.
 */
export class ByteStream {
  /**
   * Underlying `ReadableStream` instance.
   */
  public readonly stream: ReadableStream<Uint8Array>;

  /**
   * Total length of the stream in bytes.
   */
  public readonly length: number;

  constructor(stream: ReadableStream<Uint8Array>, opts: { length: number }) {
    this.stream = stream;
    this.length = opts.length;
  }
}

/**
 * Utility function to convert a `Uint8Array` to an `ArrayBuffer`.
 *
 * Required by various standards.
 *
 * @param array `Uint8Array` to convert.
 *
 * @returns An `ArrayBuffer` that contains the `Uint8Array` data.
 */
export const uint8ArrayToArrayBuffer = (array: Uint8Array): ArrayBuffer => {
  return array.buffer instanceof ArrayBuffer
    ? array.buffer.slice(array.byteOffset, array.byteOffset + array.byteLength)
    : array.slice().buffer;
};

/**
 * Convert a `Uint8Array` to a `ByteStream`.
 *
 * @param binary `Uint8Array` to convert.
 *
 * @returns A `ByteStream` that emits the `Uint8Array` chunks.
 */
export const binaryToByteStream = (binary: Uint8Array): ByteStream => {
  const buffer = uint8ArrayToArrayBuffer(binary);

  return new ByteStream(new Blob([buffer]).stream(), { length: buffer.byteLength });
};

/**
 * Convert a `ByteStream` to a `Uint8Array`.
 *
 * @param stream `ByteStream` to convert.
 *
 * @returns A `Uint8Array` that contains the streamed binary data.
 */
export const byteStreamToBinary = async (stream: ByteStream): Promise<Uint8Array> => {
  const reader = stream.stream.getReader();
  const binary = new Uint8Array(stream.length);
  let processed = 0;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    if (value) {
      binary.set(value, processed);
      processed += value.byteLength;
    }
  }

  return binary;
};

/**
 * Options for the `trackProgress` function.
 */
interface TrackProgressOptions {
  /**
   * Callback to invoke when progress is made.
   *
   * @param progress Object containing the total number of bytes processed, the
   * total length of the stream, the percentage of the stream that has been
   * processed, and the estimated time remaining in milliseconds.
   */
  progress?: (progress: {
    processed: number;
    total: number;
    percent: number;
    duration: number;
    eta: number | null;
  }) => void;

  /**
   * Callback to invoke when the stream is done.
   *
   * @param done Object containing the total number of bytes processed and the
   * duration it took to process them in milliseconds.
   */
  done?: (done: { total: number; duration: number }) => void;

  /**
   * Callback to invoke when the stream is cancelled.
   */
  cancelled?: () => void;
}

/**
 * Wrap a `ByteStream` in a progress stream that emits progress events at the
 * specified interval.
 *
 * @param src `ByteStream` to wrap.
 * @param opts Options for the progress stream.
 *
 * @returns A `ByteStream` that emits progress events at the specified interval.
 */
export const trackProgress = (
  stream: ByteStream,
  opts?: TrackProgressOptions | null | undefined,
): ByteStream => {
  const { progress, done, cancelled } = opts ?? {};

  let processed = 0;

  const reader = stream.stream.getReader();
  const start = Date.now();

  return new ByteStream(
    new ReadableStream<Uint8Array>({
      async pull(controller: ReadableStreamDefaultController<Uint8Array>) {
        try {
          const { value, done: upstreamDone } = await reader.read();

          if (upstreamDone) {
            done?.({ total: processed, duration: Date.now() - start });
            controller.close();

            return;
          }

          processed += value!.byteLength;
          controller.enqueue(value!);

          const elapsed = Date.now() - start;
          const throughput = processed / (elapsed / 1000);

          progress?.({
            processed,
            total: stream.length,
            percent: (processed / stream.length) * 100,
            duration: elapsed,
            eta:
              throughput > 0 ? ((stream.length - processed) / throughput) * 1000 : null,
          });
        } catch (err) {
          controller.error(err);
        }
      },
      async cancel(reason?: unknown) {
        await reader.cancel(reason);

        cancelled?.();
      },
    }),
    { length: stream.length },
  );
};

/**
 * Split a single `ByteStream` into two `ByteStream`s which can be consumed
 * from separately.
 *
 * @param stream `ByteStream` to split.
 *
 * @returns A tuple of two `ByteStream` instances.
 */
export const splitStream = (stream: ByteStream): [ByteStream, ByteStream] => {
  const streams = stream.stream.tee();

  return [
    new ByteStream(streams[0], { length: stream.length }),
    new ByteStream(streams[1], { length: stream.length }),
  ];
};
