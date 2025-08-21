import { type FunctionComponent, useState } from 'react';
import { Link } from 'react-router';
import { DatabaseIcon, NamespaceIconOpen } from '@/components/icon';
import { PageBody } from '@/components/layout/page';
import { CreateResourceDialog } from '../components/dialogs/create-resource';
import type { Route } from './+types/index';

export const meta = () => [
  { title: 'Overview ⋅ Hive' },
  { name: 'description', content: 'Overview your Hive instance.' },
];

const Page: FunctionComponent<Route.ComponentProps> = () => {
  const [isCreating, setIsCreating] = useState(false);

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
          <Link
            to='/resources'
            className='flex flex-col gap-1 rounded-2xl border border-card-border bg-card px-5 py-4 transition-colors duration-200 hover:bg-card-hover hover:duration-0'>
            <div className='mt-1 mb-4 flex aspect-square size-10 items-center justify-center rounded-lg bg-card-foreground text-primary-foreground'>
              <NamespaceIconOpen
                fill
                size={22}
              />
            </div>

            <h2 className='font-medium'>Explore Resources</h2>

            <p className='text-muted-foreground text-sm'>
              Explore your existing Databases and Namespaces.
            </p>
          </Link>

          <button
            type='button'
            className='flex cursor-pointer flex-col gap-1 rounded-2xl border border-card-border bg-card px-5 py-4 text-left transition-colors duration-200 hover:bg-card-hover hover:duration-0'
            onClick={() => setIsCreating(true)}>
            <div className='mt-1 mb-4 flex aspect-square size-10 items-center justify-center rounded-lg bg-card-foreground text-primary-foreground'>
              <DatabaseIcon
                fill
                size={22}
              />
            </div>

            <h2 className='font-medium'>Create a New Database</h2>

            <p className='text-muted-foreground text-sm'>
              Create a fully managed and replicated Database in milliseconds.
            </p>
          </button>

          <CreateResourceDialog
            parent={null}
            type='database'
            open={isCreating}
            onOpenChange={setIsCreating}
          />
        </div>
      </div>
    </PageBody>
  );
};

export default Page;
