import type { FunctionComponent, ReactNode } from 'react';
import { cn } from '@/utils/classes';

export const SectionTitle: FunctionComponent<{
  title: ReactNode;
  description?: ReactNode | null | undefined;
  icon?: ReactNode | null | undefined;
  actions?: ReactNode | null | undefined;
}> = ({ title, description, icon, actions }) => (
  <div className='flex flex-col gap-2'>
    <div className='flex items-start justify-between'>
      <div className='flex flex-col gap-2'>
        <div className='flex items-center gap-2'>
          {icon}
          <h1 className='font-medium text-lg'>{title}</h1>
        </div>

        {description && (
          <p className='w-5/6 text-muted-foreground text-sm'>{description}</p>
        )}
      </div>

      {actions && <div className='-mt-0.5 flex items-center gap-2'>{actions}</div>}
    </div>
  </div>
);

export const Section: FunctionComponent<{
  title?: ReactNode | null | undefined;
  children: ReactNode;
  className?: string;
}> = ({ title, children, className }) => (
  <div className={cn('flex flex-col gap-3', className)}>
    {title}

    <div className='flex flex-col gap-6 rounded-lg border border-border bg-card p-4'>
      {children}
    </div>
  </div>
);

export const SectionSeparator: FunctionComponent = () => (
  <div className='h-px w-full bg-border' />
);
