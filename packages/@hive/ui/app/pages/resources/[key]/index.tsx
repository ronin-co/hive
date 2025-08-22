import { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { Console } from '@/pages/resources/[key]/console';
import { Explorer } from '@/pages/resources/[key]/explorer';
import { BranchOverview } from '@/pages/resources/[key]/overview/branch';
import { DatabaseOverview } from '@/pages/resources/[key]/overview/database';
import { NamespaceOverview } from '@/pages/resources/[key]/overview/namespace';
import { SnapshotOverview } from '@/pages/resources/[key]/overview/snapshot';
import { getContext } from '@/utils/context';
import type { Route } from './+types/index';

const PAGE_REGEX = /^(.*?)(\/explore|\/console)?$/;

export const loader = async ({ params, context }: Route.LoaderArgs) => {
  const match = params['*']?.match(PAGE_REGEX);
  const key = match?.[1] || params['*'] || '';
  const path = match?.[2] || '/';

  const resource = new Selector(key);

  const ctx = await getContext(context);

  const metadata = await ctx.storage.getMetadata(resource);

  const resources =
    resource.type === 'namespace' || resource.type === 'database'
      ? await ctx.storage
          .list({ parent: resource as Selector<'namespace' | 'database'> })
          .then((resources) => resources.map(({ key }) => key))
      : [];

  return {
    resource: resource.key,
    path,
    metadata,
    resources,
  };
};

export const meta: Route.MetaFunction = ({ data }) => {
  const resource = new Selector(data?.resource as string);
  const path = data?.path;

  switch (path) {
    case '/explore':
      return [
        { title: `Explore ⋅ ${resource.id} ⋅ Resources ⋅ Hive` },
        { name: 'description', content: `Explore ${resource.name}.` },
      ] satisfies Route.MetaDescriptors;

    case '/console':
      return [
        { title: `Console ⋅ ${resource.id} ⋅ Resources ⋅ Hive` },
        { name: 'description', content: `Console for ${resource.name}.` },
      ] satisfies Route.MetaDescriptors;

    default:
      return [
        { title: `${resource.id} ⋅ Resources ⋅ Hive` },
        { name: 'description', content: `Overview of ${resource.name}.` },
      ] satisfies Route.MetaDescriptors;
  }
};

const Page: FunctionComponent<Route.ComponentProps> = ({ loaderData }) => {
  const resource = new Selector(loaderData.resource);
  const path = loaderData.path;
  const metadata = loaderData.metadata;
  const resources = loaderData.resources.map((key) => new Selector(key));

  return (
    <>
      {path === '/' && (
        <>
          {resource.type === 'namespace' && (
            <NamespaceOverview
              resource={resource}
              metadata={metadata}
              resources={resources}
            />
          )}

          {resource.type === 'database' && (
            <DatabaseOverview
              resource={resource}
              metadata={metadata}
              resources={resources}
            />
          )}

          {resource.type === 'branch' && (
            <BranchOverview
              resource={resource}
              metadata={metadata}
              resources={resources}
            />
          )}

          {resource.type === 'snapshot' && (
            <SnapshotOverview
              resource={resource}
              metadata={metadata}
              resources={resources}
            />
          )}
        </>
      )}

      {path === '/explore' && <Explorer resource={resource} />}

      {path === '/console' && <Console resource={resource} />}
    </>
  );
};

export default Page;
