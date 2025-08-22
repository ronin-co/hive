import type { FunctionComponent, ReactNode } from 'react';

export const Title: FunctionComponent<{
  icon?: ReactNode | null | undefined;
  title: ReactNode;
}> = ({ icon, title }) => {
  return (
    <div className='flex items-center gap-3'>
      {icon}
      <h1 className='font-medium text-xl'>{title}</h1>
    </div>
  );
};
