import { PageTitle } from '@/components/layout/page';

export const meta = () => [
  { title: 'Preferences ⋅ Hive' },
  {
    name: 'description',
    content: 'Manage your personal preferences.',
  },
];

const Page = () => {
  return <PageTitle title='Preferences' />;
};

export default Page;
