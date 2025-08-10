import type { FunctionComponent } from 'react';
import { Outlet, redirect } from 'react-router';
import { Navigation } from '@/components/navigation';
import { SidebarInset, SidebarProvider } from '@/components/sidebar';
import { auth } from '@/utils/auth';
import type { Route } from '../+types/root';

export const loader = async ({ request }: Route.LoaderArgs) => {
  const { token } = await auth(request);
  if (!token) return redirect('/auth/sign-in');
};

const Layout: FunctionComponent = () => (
  <SidebarProvider>
    <Navigation />

    <SidebarInset>
      <Outlet />
    </SidebarInset>
  </SidebarProvider>
);

export default Layout;
