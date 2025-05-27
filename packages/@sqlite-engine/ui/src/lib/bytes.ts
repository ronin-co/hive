const BYTES_FORMATTER = new Intl.NumberFormat('en', {
  notation: 'compact',
  style: 'unit',
  unit: 'byte',
  unitDisplay: 'narrow',
  maximumFractionDigits: 1,
});

export const formatBytes = (bytes: number) => BYTES_FORMATTER.format(bytes);
