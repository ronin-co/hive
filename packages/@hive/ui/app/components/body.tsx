import type { FunctionComponent, PropsWithChildren } from 'react';

export const Body: FunctionComponent<PropsWithChildren> = ({ children }) => {
  return <div className='flex flex-1 flex-col gap-4 p-6 pt-0'>{children}</div>;
};
