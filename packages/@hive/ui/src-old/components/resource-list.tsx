import type { Selector } from '@hive/sdk/selector';
import type { FC } from 'hono/jsx';
import { Section } from '@/components/section';
import { Cell, List, Row } from '@/components/list';
import { Link } from '@/components/link';
import { formatBytes } from '@hive/sdk/format';
import { Button } from '@/components/button';
import { ConsoleIcon, DownloadIcon, PlusIcon, SchemaIcon } from '@/components/icon';
import {
  getCapitalizedResourceType,
  getCapitalizedResourceTypePlural,
} from '../lib/selector';

export const ResourceList: FC<{
  type: Selector['type'];
  parent?: Selector<'namespace' | 'database' | 'snapshot' | 'branch'> | null | undefined;
  resources: Array<Selector<'namespace' | 'database' | 'snapshot' | 'branch'>>;
}> = ({ type, parent, resources }) => {
  const singularType = getCapitalizedResourceType(type);
  const pluralType = getCapitalizedResourceTypePlural(type);

  return (
    <Section title={pluralType}>
      <div class='-mt-3'>
        <Button
          href={`/resources/create?type=${type}${parent ? `&parent=${encodeURIComponent(parent.key)}` : ''}`}
          icon={<PlusIcon />}>
          Create {singularType}
        </Button>
      </div>

      {resources.length > 0 && (
        <List header={type === 'namespace' ? ['ID'] : ['ID', 'Size', null]}>
          {resources.map((subresource) => (
            <Row key={subresource.key}>
              <Cell compact={true}>
                <Link href={`/resources/${subresource.key}`}>{subresource.id}</Link>
              </Cell>

              {type !== 'namespace' && <Cell compact={true}>{formatBytes(8192)}</Cell>}

              {type !== 'namespace' && (
                <Cell
                  compact={true}
                  class='flex flex-row justify-end gap-2'>
                  <Button
                    href={`/resources/${subresource.key}?d=db.sqlite`}
                    icon={<DownloadIcon />}
                  />

                  <Button
                    href={`/resources/${subresource.key}/explore`}
                    icon={<SchemaIcon />}
                  />

                  <Button
                    href={`/resources/${subresource.key}/console`}
                    icon={<ConsoleIcon />}
                  />
                </Cell>
              )}
            </Row>
          ))}
        </List>
      )}
    </Section>
  );
};
