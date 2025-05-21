import { exists, readdir } from 'node:fs/promises';
import { $, file } from 'bun';

// 1. Add git tags.
await $`bunx changeset tag`;

// 2. Resolve all packages.
const packages = new Array<{
  name: string;
  version: string;
  access: 'public' | 'restricted';
  dir: string;
}>();

const workspaces = await file('package.json')
  .text()
  .then((json) => JSON.parse(json) as { workspaces: Array<string> | undefined })
  .then((json) => (Array.isArray(json.workspaces) ? json.workspaces : []));

for (const workspace of workspaces) {
  const directories = await readdir(workspace.replace('/*', ''), {
    withFileTypes: true,
  })
    .then((entries) => entries.filter((entry) => entry.isDirectory()))
    .then((entries) => entries.map((entry) => entry.name));

  for (const directory of directories) {
    const manifest = `${workspace.replace('/*', '')}/${directory}/package.json`;

    if (await exists(manifest)) {
      const json = await file(manifest)
        .text()
        .then(
          (json) =>
            JSON.parse(json) as { name: string; version?: string; private?: boolean },
        );

      if (!json.version) {
        console.warn(`Package \`${json.name}\` has no version, skipping.`);
        continue;
      }

      if (json.version === '0.0.0') {
        console.warn(`Package \`${json.name}\` has version \`0.0.0\`, skipping.`);
        continue;
      }

      packages.push({
        name: json.name,
        version: json.version,
        access: json.private === false ? 'public' : 'restricted',
        dir: `${workspace.replace('/*', '')}/${directory}`,
      });
    }
  }
}

// 3. Release all packages.
await Promise.all(
  packages.map(async ({ dir, name, version, access }) => {
    const versions = await fetch(
      `https://registry.npmjs.org/${encodeURIComponent(name)}`,
    ).then(async (res) => {
      if (res.status === 404) return [];

      if (res.status === 200)
        return (res.json() as Promise<{ versions: Record<string, unknown> }>).then(
          (json) => Object.keys(json.versions),
        );

      throw new Error(
        `Failed to check package ${name} (${res.status} ${res.statusText}).`,
      );
    });

    if (versions.includes(version)) {
      console.info(`Package ${name}@${version} has already been published, skipping.`);
      return;
    }

    await $`cd ${dir} && bun publish --access ${access} --yes`;
  }),
).catch((err) => {
  const error = err instanceof Error ? err : new Error(String(err));

  console.debug(error);
  console.error(error.message);

  process.exit(1);
});
