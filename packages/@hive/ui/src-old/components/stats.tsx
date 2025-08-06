import clsx from 'clsx';
import type { Child, FC } from 'hono/jsx';

export interface Stat {
  name: Child;
  value: Child;
}

export const Stats: FC<{
  stats: Array<Stat>;
  class?: string;
}> = ({ stats, class: className }) => (
  <dl
    class={clsx(
      'grid max-w-5xl grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4',
      className,
    )}>
    {stats.map((stat) => (
      <div
        key={stat.name}
        class='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
        <dt class='text-neutral-500 text-sm/6 dark:text-neutral-500'>{stat.name}</dt>

        <dd class='w-full flex-none font-medium text-3xl/10 text-neutral-900 tracking-tight dark:text-neutral-100'>
          {stat.value}
        </dd>
      </div>
    ))}
  </dl>
);
