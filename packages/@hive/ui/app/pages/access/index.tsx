import { PageTitle } from '@/components/layout/page';

export const meta = () => [
  { title: 'Access ⋅ Hive' },
  {
    name: 'description',
    content: 'Manage authentication and authorization for Namespaces and Databases.',
  },
];

const Page = () => {
  return <PageTitle title='Access' />;
};

export default Page;
