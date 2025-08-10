import type { FunctionComponent } from 'react';
import { Outlet } from 'react-router';

const Layout: FunctionComponent = () => (
  <div className='flex h-screen w-screen items-center justify-center'>
    <Outlet />
  </div>
);

export default Layout;
