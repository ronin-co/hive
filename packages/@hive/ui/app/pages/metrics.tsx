import { MetricsIcon } from '@/components/icon';
import { PageTitle } from '@/components/layout/page';

export const meta = () => [
  { title: 'Metrics ⋅ Hive' },
  {
    name: 'description',
    content: 'Review Instance and Resource metrics.',
  },
];

const Page = () => {
  return (
    <PageTitle
      icon={<MetricsIcon fill />}
      title='Metrics'
    />
  );
};

export default Page;
