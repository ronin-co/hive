import { InvalidBinaryContentsError } from '@/lib/errors';

export const SQLITE_HEADER = new Uint8Array([
  83, 81, 76, 105, 116, 101, 32, 102, 111, 114, 109, 97, 116, 32, 51, 0, 16, 0, 1, 1, 12,
  64, 32, 32, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 4, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 46, 110, 186, 13, 0, 0, 0, 0,
  15, 244, 0, 15, 195,
]);

export const SQLITE_FIXTURE = (() => {
  const buffer = new Uint8Array(8192);
  buffer.set(SQLITE_HEADER, 0);

  return buffer;
})();

export const validateSqliteBinary = (buffer: Uint8Array) => {
  // Ensure the buffer is not empty.
  if (buffer.length === 0) {
    throw new InvalidBinaryContentsError(
      'Invalid SQLite binary (provided buffer is empty).',
    );
  }

  // Ensure the header contains the correct magic number.
  if (buffer[0] !== 83 || buffer[1] !== 81 || buffer[2] !== 76 || buffer[3] !== 105) {
    throw new InvalidBinaryContentsError('Invalid SQLite binary (invalid magic number).');
  }
};
