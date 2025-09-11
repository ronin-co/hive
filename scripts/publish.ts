import { $, file } from 'bun';

await $`bun run build`;

// Resolve the manifest.
const manifest = await file('packages/hive/package.json')
  .text()
  .then(
    (json) => JSON.parse(json) as { name: string; version: string; private: boolean },
  );

// Exit if the package has no version.
if (manifest.version === '0.0.0') {
  console.warn(`Package \`${manifest.name}\` has version \`0.0.0\`, skipping.`);

  process.exit(0);
}

// Add git tags.
await $`bunx changeset tag`;

// Resolve the new version.
const version = await file(`packages/${manifest.name}/package.json`)
  .text()
  .then((json) => JSON.parse(json) as { version: string })
  .then((json) => json.version);

// Fetch published versions from the registry.
const versions = await fetch(
  `https://registry.npmjs.org/${encodeURIComponent(manifest.name)}`,
).then(async (res) => {
  if (res.status === 404) return [];

  if (res.status === 200)
    return (res.json() as Promise<{ versions: Record<string, unknown> }>).then((json) =>
      Object.keys(json.versions),
    );

  throw new Error(
    `Failed to check package \`${manifest.name}\` (${res.status} ${res.statusText}).`,
  );
});

// Exit if the package has already been published.
if (versions.includes(version)) {
  console.info(
    `Package \`${manifest.name}@${version}\` has already been published, skipping.`,
  );

  process.exit(0);
}

// Publish the package.
await $`cd packages/${manifest.name} && bun publish --access ${manifest.private === false ? 'public' : 'restricted'} --yes`;
