import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Button } from '@/lib/ui/button';
import { Header } from '@/lib/ui/header';
import { PlusIcon } from '@/lib/ui/icon';
import { Layout } from '@/lib/ui/layout';
import {} from '@/lib/ui/list';
import { Paragraph } from '@/lib/ui/paragraph';
import { Section } from '@/lib/ui/section';
import { type Stat, Stats } from '@/lib/ui/stats';
import type { Credentials } from '@sqlite-engine/sdk';

export const AuthDetails = factory.createHandlers(
  auth({ resource: null }),

  (c) => {
    const credentials = new Array<Credentials>();

    const stats: Array<Stat> = [
      {
        name: 'Total Credentials',
        value: credentials.length,
      },
    ];

    return c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={[{ label: 'Auth', href: '/auth' }]}
          bar={
            <div class='flex flex-row gap-2'>
              <Button
                href='/auth/credentials/create'
                icon={<PlusIcon />}>
                Create Credentials
              </Button>
            </div>
          }
        />

        <Body>
          <Section title='Credentials'>
            <Stats stats={stats} />
          </Section>

          <Section>
            <Paragraph>No Credentials found.</Paragraph>
          </Section>
        </Body>
      </Layout>,
    );
  },
);
