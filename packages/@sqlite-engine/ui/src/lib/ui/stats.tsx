import clsx from 'clsx';
import type { FC } from 'hono/jsx';

import type { Child } from 'hono/jsx';

export interface Stat {
  name: Child;
  value: Child;
}

export const Stats: FC<{
  stats: Array<Stat>;
}> = ({ stats }) => (
  <dl class='grid max-w-3xl grid-cols-1 gap-px sm:grid-cols-2 lg:grid-cols-3'>
    {stats.map((stat, index) => (
      <div
        key={stat.name}
        class={clsx(
          'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-4',
          {
            'pr-4 pl-0': index === 0,
            'px-4': index !== 0 && index !== stats.length - 1,
            'pr-0 pl-4': index === stats.length - 1,
          },
        )}>
        <dt class='text-neutral-400 text-sm/6 dark:text-neutral-500'>{stat.name}</dt>

        <dd class='w-full flex-none font-medium text-3xl/10 text-neutral-900 tracking-tight dark:text-neutral-100'>
          {stat.value}
        </dd>
      </div>
    ))}
  </dl>
);
