import clsx from 'clsx';
import type { FunctionComponent } from 'react';

export const StatusBadge: FunctionComponent<{
  color: 'green' | 'yellow';
  class?: string;
}> = ({ color, class: nativeClass }) => (
  <span className={clsx('flex flex-row items-center gap-2 px-1 text-sm', nativeClass)}>
    <span className='relative size-2'>
      <span
        className={clsx('absolute inset-0 animate-ping rounded-full', {
          'bg-green-400/60': color === 'green',
          'bg-yellow-400/60': color === 'yellow',
        })}
      />

      <span
        className={clsx('absolute inset-0 rounded-full', {
          'bg-green-400 dark:bg-green-500': color === 'green',
          'bg-yellow-400 dark:bg-yellow-500': color === 'yellow',
        })}
      />
    </span>
  </span>
);
