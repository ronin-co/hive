import { PageTitle } from '@/components/layout/page';

export const meta = () => [
  { title: 'Metrics ⋅ Hive' },
  {
    name: 'description',
    content: 'Review metrics for the Hive instance and individual resources.',
  },
];

const Page = () => {
  return <PageTitle title='Metrics' />;
};

export default Page;
