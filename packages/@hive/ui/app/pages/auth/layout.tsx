import type { FunctionComponent } from 'react';
import { Outlet } from 'react-router';

const Layout: FunctionComponent = () => (
  <div className='flex h-screen w-screen items-center justify-center bg-background text-foreground'>
    <Outlet />
  </div>
);

export default Layout;
