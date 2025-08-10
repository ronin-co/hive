import clsx from 'clsx';
import type { FunctionComponent, ReactNode } from 'react';

export interface Stat {
  name: string;
  value: ReactNode;
}

export const Stats: FunctionComponent<{
  stats: Array<Stat>;
  class?: string;
}> = ({ stats, class: className }) => (
  <dl
    className={clsx(
      'grid max-w-5xl grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4',
      className,
    )}>
    {stats.map((stat) => (
      <div
        key={stat.name}
        className='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
        <dt className='text-neutral-500 text-sm/6 dark:text-neutral-500'>{stat.name}</dt>

        <dd className='w-full flex-none font-medium text-3xl/10 text-neutral-900 tracking-tight dark:text-neutral-100'>
          {stat.value}
        </dd>
      </div>
    ))}
  </dl>
);
