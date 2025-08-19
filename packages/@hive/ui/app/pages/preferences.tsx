import { SettingsIcon } from '@/components/icon';
import { PageTitle } from '@/components/layout/page';

export const meta = () => [
  { title: 'Preferences ⋅ Hive' },
  {
    name: 'description',
    content: 'Manage your preferences.',
  },
];

const Page = () => {
  return (
    <PageTitle
      icon={<SettingsIcon />}
      title='Preferences'
    />
  );
};

export default Page;
