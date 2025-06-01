import { formatBytes } from '@/lib/bytes';
import { factory } from '@/lib/factory';
import { auth } from '@/lib/middleware';
import { Body } from '@/lib/ui/body';
import { Header } from '@/lib/ui/header';
import { Layout } from '@/lib/ui/layout';
import { Link } from '@/lib/ui/link';
import { Cell } from '@/lib/ui/list';
import { Row } from '@/lib/ui/list';
import { List } from '@/lib/ui/list';
import { Section } from '@/lib/ui/section';
import { type Stat, Stats } from '@/lib/ui/stats';
import { StatusBadge } from '@/lib/ui/status-badge';

export const InstanceDetails = factory.createHandlers(
  auth({ resource: null }),

  async (c) => {
    const resources = await c.env.storage.list({
      parent: null,
      trace: c.get('trace'),
    });

    const clients = [
      {
        status: 'connected',
        name: 'eu-west-1',
        seen: new Date(),
        latency: 2,
        subscriptions: 182,
      },
      {
        status: 'connected',
        name: 'us-east-1',
        seen: new Date(),
        latency: 102,
        subscriptions: 982,
      },
      {
        status: 'disconnected',
        name: 'eu-central-1',
        seen: new Date(),
        latency: 18,
        subscriptions: 12,
      },
      {
        status: 'reconnecting',
        name: 'eu-central-1',
        seen: new Date(),
        latency: 18,
        subscriptions: 12,
      },
      {
        status: 'disconnected',
        name: 'us-west-1',
        seen: new Date(),
        latency: 42,
        subscriptions: 941,
      },
    ];

    const resourceStats: Array<Stat> = [
      {
        name: 'Total Resources',
        value: resources.length,
      },
      {
        name: 'Open Resources',
        value: resources.length,
      },
    ];

    const storageStats: Array<Stat> = [
      {
        name: 'Managed Total',
        value: formatBytes(resources.length * 8192),
      },
      {
        name: 'Managed State',
        value: formatBytes(resources.length * 8192),
      },
      {
        name: 'Managed Logs',
        value: formatBytes(resources.length * 8),
      },
      {
        name: 'Managed Metadata',
        value: formatBytes(resources.length * 8),
      },
    ];

    const serverStats: Array<Stat> = [
      {
        name: 'Connected Clients',
        value: formatBytes(resources.length * 8192),
      },
      {
        name: 'Open Subscriptions',
        value: formatBytes(resources.length * 8192),
      },
      {
        name: 'Replicated Resources',
        value: formatBytes(resources.length * 8192),
      },
    ];

    return c.html(
      <Layout url={new URL(c.req.url)}>
        <Header
          url={new URL(c.req.url)}
          breadcrumbs={[{ label: 'Overview', href: '/' }]}
        />

        <Body>
          <Section title='Resources'>
            <Stats stats={resourceStats} />
          </Section>

          <Section title='Storage'>
            <Stats stats={storageStats} />
          </Section>

          <Section title='Server'>
            <Stats stats={serverStats} />

            <List header={['Client Name', 'Latency', 'Last Seen', 'Subscriptions']}>
              {clients.map((client) => (
                <Row key={client.name}>
                  <Cell compact={true}>
                    <div class='flex flex-row items-center gap-2'>
                      <StatusBadge
                        color={client.status === 'reconnecting' ? 'yellow' : 'green'}
                      />

                      <Link href={`/resources/${client.name}`}>{client.name}</Link>
                    </div>
                  </Cell>

                  <Cell compact={true}>{client.latency}ms</Cell>

                  <Cell compact={true}>{client.seen.toLocaleString()}</Cell>

                  <Cell compact={true}>{client.subscriptions} Resources</Cell>
                </Row>
              ))}
            </List>
          </Section>
        </Body>
      </Layout>,
    );
  },
);
