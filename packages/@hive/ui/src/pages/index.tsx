import { Body } from '@/components/body';
import { Header } from '@/components/header';
import { Layout } from '@/components/layout';
import { Section } from '@/components/section';
import { type Stat, Stats } from '@/components/stats';
import { formatBytes } from '@hive/sdk/format';
import { factory } from '@hive/server/factory';

export const Index = factory.createHandlers(async (c) => {
  const resources = await c.env.storage.list({
    parent: null,
    trace: c.get('trace'),
  });

  const _clients = [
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
      name: 'Managed History',
      value: formatBytes(resources.length * 8192),
    },
    {
      name: 'Managed Metadata',
      value: formatBytes(resources.length * 8192),
    },
  ];

  const _serverStats: Array<Stat> = [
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
        <Section title='Overview'>
          <Stats stats={resourceStats} />
        </Section>

        <Section title='Storage'>
          <Stats stats={storageStats} />
        </Section>

        {/* <Section title='Server'>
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
        </Section> */}
      </Body>
    </Layout>,
  );
});
