import type { FunctionComponent } from 'react';
import { DatabaseIcon, ImportIcon } from '@/components/icon';
import { PageBody } from '@/components/layout/page';
import type { Route } from './+types/index';

export const meta = () => [
  { title: 'Overview ⋅ Hive' },
  { name: 'description', content: 'Overview your Hive instance.' },
];

const Page: FunctionComponent<Route.ComponentProps> = () => {
  return (
    <PageBody className='items-center'>
      <div className='flex w-full max-w-2xl flex-col gap-10 pt-48'>
        <div className='flex flex-col gap-1.5'>
          <h1 className='font-medium text-3xl text-primary'>Welcome to Hive!</h1>

          <p className='text-muted-foreground text-sm'>
            Create, store and manage your Databases.
          </p>
        </div>

        <div className='grid grid-cols-2 gap-4'>
          <div className='flex flex-col gap-1 rounded-2xl border border-card-border bg-card px-5 py-4'>
            <div className='mt-1 mb-4 flex aspect-square size-10 items-center justify-center rounded-lg bg-card-foreground text-primary-foreground'>
              <DatabaseIcon size={22} />
            </div>

            <h2 className='font-medium'>Create an Empty Database</h2>

            <p className='text-muted-foreground text-sm'>
              Create a fully managed and replicated database in milliseconds.
            </p>
          </div>

          <div className='flex flex-col gap-1 rounded-2xl border border-card-border bg-card px-5 py-4'>
            <div className='mt-1 mb-4 flex aspect-square size-10 items-center justify-center rounded-lg bg-card-foreground text-primary-foreground'>
              <ImportIcon size={22} />
            </div>

            <h2 className='font-medium'>Import a Database</h2>

            <p className='text-muted-foreground text-sm'>
              Import data from an existing SQLite database.
            </p>
          </div>
        </div>
      </div>
    </PageBody>
  );
};

export default Page;
