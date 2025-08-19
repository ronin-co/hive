import type { FunctionComponent } from 'react';

export const FormBody: FunctionComponent<{
  children: React.ReactNode;
}> = ({ children }) => {
  return <div className='flex flex-col gap-4'>{children}</div>;
};
