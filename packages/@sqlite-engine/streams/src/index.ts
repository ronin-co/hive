/**
 * Simple wrapper around a `ReadableStream` that provides a total length of the
 * streamed binary data.
 */
export class ByteStream extends ReadableStream<Uint8Array> {
  /**
   * Total length of the stream in bytes.
   */
  public readonly length: number;

  constructor(src: UnderlyingSource<Uint8Array>, opts: { length: number }) {
    super(src);

    this.length = opts.length;
  }
}

/**
 * Convert a `Uint8Array` to a `ByteStream`.
 *
 * @param binary `Uint8Array` to convert.
 * @param opts Options for the conversion.
 * @param opts.chunk Size of the chunks to emit. Defaults to 1MB.
 *
 * @returns A `ByteStream` that emits the `Uint8Array` chunks.
 */
export const binaryToByteStream = (
  binary: Uint8Array,
  opts?: { chunk?: number },
): ByteStream => {
  let offset = 0;
  const chunkSize = opts?.chunk ?? 1024 * 1024;

  return new ByteStream(
    {
      pull(controller) {
        if (offset >= binary.byteLength) {
          controller.close();
          return;
        }

        const end = Math.min(offset + chunkSize, binary.byteLength);

        controller.enqueue(binary.subarray(offset, end));
        offset = end;
      },
    },
    { length: binary.length },
  );
};

/**
 * Convert a `ByteStream` to a `Uint8Array`.
 *
 * @param stream `ByteStream` to convert.
 *
 * @returns A `Uint8Array` that contains the streamed binary data.
 */
export const byteStreamToBinary = async (stream: ByteStream): Promise<Uint8Array> => {
  const reader = stream.getReader();
  const binary = new Uint8Array(stream.length);
  let processed = 0;

  console.log('reader', reader);

  while (true) {
    const { value, done } = await reader.read();
    console.log({ value, done });
    if (done) break;

    if (value) {
      binary.set(value, processed);
      processed += value.byteLength;
    }
  }

  return binary;
};

/**
 * Options for the `streamProgress` function.
 */
interface StreamProgressOptions {
  /**
   * The interval at which to emit progress events. Defaults to 1MB.
   */
  every?: number;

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
export const streamProgress = (
  src: ByteStream,
  opts: StreamProgressOptions,
): ByteStream => {
  const { every = 1024 * 1024, progress, done, cancelled } = opts;

  let processed = 0;
  let nextUpdate = every;

  const reader = src.getReader();
  const start = Date.now();

  return new ByteStream(
    {
      async pull(controller) {
        try {
          const { value, done: upstreamDone } = await reader.read();

          if (upstreamDone) {
            done?.({ total: processed, duration: Date.now() - start });
            controller.close();

            return;
          }

          processed += value!.byteLength;
          controller.enqueue(value!);

          if (processed >= nextUpdate) {
            nextUpdate += every;
            const elapsed = Date.now() - start;
            const throughput = processed / (elapsed / 1000);

            progress?.({
              processed,
              total: src.length,
              percent: (processed / src.length) * 100,
              eta: throughput > 0 ? ((src.length - processed) / throughput) * 1000 : null,
            });
          }
        } catch (err) {
          controller.error(err);
        }
      },
      cancel(reason) {
        reader.cancel(reason);
        cancelled?.();
      },
    },
    { length: src.length },
  );
};
