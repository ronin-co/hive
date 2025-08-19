import { AuthIcon } from '@/components/icon';
import { PageTitle } from '@/components/layout/page';

export const meta = () => [
  { title: 'Auth ⋅ Hive' },
  {
    name: 'description',
    content: 'Manage authentication and authorization for the Hive instance.',
  },
];

const Page = () => {
  return (
    <PageTitle
      icon={<AuthIcon fill />}
      title='Auth'
    />
  );
};

export default Page;
