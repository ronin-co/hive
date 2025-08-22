import type { FunctionComponent, ReactNode } from 'react';

export interface Stat {
  key: string;
  label: string;
  value: ReactNode;
}

export const Stats: FunctionComponent<{
  stats: Array<Stat>;
}> = ({ stats }) => {
  if (stats.length === 0) return null;

  return (
    <dl className='grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4'>
      {stats.map((stat) => (
        <div
          key={stat.key}
          className='flex flex-col gap-1 rounded-xl border border-card-border bg-card px-4.5 py-4'>
          <dt className='text-muted-foreground text-xs'>{stat.label}</dt>

          <dd className='w-full flex-none font-medium text-2xl tracking-tight'>
            {stat.value}
          </dd>
        </div>
      ))}
    </dl>
  );
};
