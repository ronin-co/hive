import type { FunctionComponent, PropsWithChildren } from 'react';
import { LinkIcon } from '@/components/icon';

export const Link: FunctionComponent<
  PropsWithChildren<{ href: string; arrow?: boolean }>
> = ({ children, href, arrow = true }) => {
  return (
    <a
      className='group inline-flex flex-row items-center gap-1 font-medium text-neutral-900 transition duration-300 hover:duration-0 dark:text-neutral-100'
      href={href}>
      {children}

      {arrow && (
        <LinkIcon
          size={14}
          strokeWidth={2.5}
        />
      )}
    </a>
  );
};
