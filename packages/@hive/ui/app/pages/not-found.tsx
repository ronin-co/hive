import type { FunctionComponent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/button';
import { Card, CardDescription, CardFooter, CardTitle } from '@/components/card';
import { NotFoundIcon } from '@/components/icon';

export const meta = () => [
  { title: 'Not Found ⋅ Hive' },
  { name: 'description', content: 'The resource you are looking was not found.' },
];

const Page: FunctionComponent = () => {
  const navigate = useNavigate();

  return (
    <div className='flex h-screen w-screen items-center justify-center bg-background text-foreground'>
      <Card className='w-full max-w-sm'>
        <div className='flex flex-col items-center gap-5 px-6 py-3'>
          <div className='flex items-center justify-center gap-3'>
            <div className='flex aspect-square size-12 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
              <NotFoundIcon size={24} />
            </div>
          </div>

          <div className='flex flex-col items-center gap-2'>
            <CardTitle>Not Found</CardTitle>
            <CardDescription>The resource you are looking was not found.</CardDescription>
          </div>
        </div>

        <CardFooter className='flex-col gap-2'>
          <Button
            onClick={() => navigate('/')}
            className='w-full'>
            Back to Overview
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};

export default Page;
