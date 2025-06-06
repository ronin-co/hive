import ms from 'ms';
import bytes from 'bytes';

export const formatDuration = (input: number): string =>
  `${ms(Number(input.toFixed(2)))}`;

export const formatBytes = (input: number): string => {
  const res = bytes.format(input, { unitSeparator: ' ' });
  if (!res) throw new Error(`Failed to format bytes: ${input}`);

  return res;
};
