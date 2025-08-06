import clsx from 'clsx';
import type { FC } from 'hono/jsx';

export const StatusBadge: FC<{
  color: 'green' | 'yellow';
  class?: string;
}> = ({ color, class: nativeClass }) => (
  <span class={clsx('flex flex-row items-center gap-2 px-1 text-sm', nativeClass)}>
    <span class='relative size-2'>
      <span
        class={clsx('absolute inset-0 animate-ping rounded-full', {
          'bg-green-400/60': color === 'green',
          'bg-yellow-400/60': color === 'yellow',
        })}
      />

      <span
        class={clsx('absolute inset-0 rounded-full', {
          'bg-green-400 dark:bg-green-500': color === 'green',
          'bg-yellow-400 dark:bg-yellow-500': color === 'yellow',
        })}
      />
    </span>
  </span>
);
