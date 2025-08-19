import type { FunctionComponent, PropsWithChildren } from 'react';
import { Link as RouterLink } from 'react-router';
import { cn } from '@/utils/classes';

export const Link: FunctionComponent<
  PropsWithChildren<{ to: string; className?: string }>
> = ({ children, className, to }) => {
  return (
    <RouterLink
      to={to}
      className={cn(
        'group inline-flex flex-row items-center gap-1 font-medium text-primary underline decoration-transparent transition-all duration-300 hover:decoration-primary hover:duration-0',
        className,
      )}>
      {children}
    </RouterLink>
  );
};
