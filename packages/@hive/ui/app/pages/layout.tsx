import { Selector } from '@hive/sdk/selector';
import type { FunctionComponent } from 'react';
import { Outlet, redirect } from 'react-router';
import { SidebarProvider } from '@/components/layout/sidebar/provider';
import { auth } from '@/utils/auth';
import { getContext } from '@/utils/context';
import type { Route } from '../+types/root';
import { Page } from '../components/layout/page';

export const loader = async ({ request, context }: Route.LoaderArgs) => {
  const ctx = await getContext(context);

  const { token } = await auth(request);
  if (!token) return redirect('/auth/sign-in');

  const resources = await ctx.storage.list({ parent: null });

  return { resources: resources.map((r) => r.key) };
};

const Layout: FunctionComponent<
  Omit<Route.ComponentProps, 'loaderData'> & {
    loaderData: { resources: Array<string> };
  }
> = ({ loaderData }) => {
  const resources = loaderData.resources.map((key) => new Selector(key));

  const namespaces: Array<Selector<'namespace'>> = [];
  const databases: Array<Selector<'database'>> = [];

  for (const resource of resources) {
    if (resource.type === 'namespace') namespaces.push(resource as Selector<'namespace'>);
    if (resource.type === 'database') databases.push(resource as Selector<'database'>);
  }

  return (
    <SidebarProvider>
      <Page>
        <Outlet />
      </Page>
    </SidebarProvider>
  );
};

export default Layout;
