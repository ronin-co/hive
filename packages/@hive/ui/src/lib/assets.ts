/**
 * Path to the directory containing the client-side assets.
 *
 * Has a value of `null` if not resolved yet.
 */
let dir: string | null = null;

/**
 * Get the directory containing the client-side assets.
 *
 * @returns Path to the directory containing the client-side assets.
 */
export const getAssetsDirectory = (): string => {
  // Return the cached value if it exists.
  if (dir) return dir;

  try {
    if (!dir)
      dir = import.meta
        .resolve('@hive/ui/package.json')
        .replace('file://', '')
        .replace('package.json', 'dist/assets');
  } catch (err) {
    console.warn(err);
  }

  try {
    if (!dir)
      dir = import.meta
        .resolve('hive/package.json')
        .replace('file://', '')
        .replace('package.json', 'dist/ui/assets');
  } catch (err) {
    console.warn(err);
  }

  if (!dir) {
    throw new Error(
      'Could not resolve directory containing client-side assets. Please provide the path when configuring the `ui` handler.',
    );
  }

  return dir;
};
