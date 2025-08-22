import { Selector } from '@hive/sdk/selector';
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { type FunctionComponent, type ReactNode, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/button';
import { DeleteResourceDialog } from '@/components/dialogs/delete-resource';
import { MergeBranchDialog } from '@/components/dialogs/merge-branch';
import { RestoreSnapshotDialog } from '@/components/dialogs/restore-snapshot';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/dropdown-menu';
import {
  ConsoleIcon,
  CopyIcon,
  DownloadIcon,
  LinkIcon,
  MergeIcon,
  MoreIcon,
  ResourceIcon,
  RestoreIcon,
  SchemaIcon,
  TrashIcon,
} from '@/components/icon';
import { Link } from '@/components/link';
import { Table, TableBody, TableCell, TableRow } from '@/components/table';
import { cn } from '@/utils/classes';

export type Resource = {
  id: string;
  key: string;
  type: Selector['type'];
};

export const ResourcesList: FunctionComponent<{
  resources: Array<Selector>;
  empty?: ReactNode | null | undefined;
}> = ({ resources, empty }) => {
  const navigate = useNavigate();

  const [toDelete, setToDelete] = useState<string | null>(null);
  const [toMerge, setToMerge] = useState<string | null>(null);
  const [toRestore, setToRestore] = useState<string | null>(null);

  const columns: Array<ColumnDef<Resource>> = [
    {
      accessorKey: 'id',
      header: 'Slug',
      cell: ({ row }) => {
        return (
          <span className='ml-1 flex flex-row items-center gap-2.5'>
            <ResourceIcon
              size={20}
              type={row.original.type}
            />

            <Link
              to={`/resources/${row.original.key}`}
              className='truncate font-medium'>
              {row.original.id}
            </Link>
          </span>
        );
      },
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        return (
          <div className='flex justify-end'>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant='ghost'
                  size='icon'>
                  <MoreIcon />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align='end'>
                {row.original.type === 'snapshot' && (
                  <>
                    <DropdownMenuGroup>
                      <DropdownMenuItem onSelect={() => setToRestore(row.original.key)}>
                        <RestoreIcon size={16} />
                        Restore
                      </DropdownMenuItem>
                    </DropdownMenuGroup>

                    <DropdownMenuSeparator />
                  </>
                )}

                {row.original.type === 'branch' && (
                  <>
                    <DropdownMenuGroup>
                      <DropdownMenuItem onSelect={() => setToMerge(row.original.key)}>
                        <MergeIcon size={16} />
                        Merge
                      </DropdownMenuItem>
                    </DropdownMenuGroup>

                    <DropdownMenuSeparator />
                  </>
                )}

                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() =>
                      window.open(`/resources/${row.original.key}`, '_blank')
                    }>
                    <LinkIcon size={16} />
                    Open
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={() =>
                      navigator.clipboard
                        .writeText(row.original.key)
                        .then(() => toast.success('Copied to Clipboard'))
                    }>
                    <CopyIcon size={16} />
                    Copy ID
                  </DropdownMenuItem>

                  {(row.original.type === 'database' ||
                    row.original.type === 'branch' ||
                    row.original.type === 'snapshot') && (
                    <>
                      <DropdownMenuSeparator />

                      <DropdownMenuItem
                        onClick={() =>
                          navigate(`/resources/${row.original.key}/console`)
                        }>
                        <ConsoleIcon size={16} />
                        Console
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onClick={() =>
                          navigate(`/resources/${row.original.key}/explore`)
                        }>
                        <SchemaIcon size={16} />
                        Explore
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onClick={() =>
                          window.open(
                            `/api/v1/resources/${row.original.key}/contents`,
                            '_blank',
                          )
                        }>
                        <DownloadIcon size={16} />
                        Download
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuGroup>

                <DropdownMenuSeparator />

                <DropdownMenuGroup>
                  <DropdownMenuItem
                    variant='destructive'
                    onSelect={() => setToDelete(row.original.key)}>
                    <TrashIcon size={16} />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const data = useMemo(
    () =>
      resources.map(
        (resource) =>
          ({
            id: resource.id,
            key: resource.key,
            type: resource.type,
          }) satisfies Resource,
      ),
    [resources],
  );

  const table = useReactTable({
    data,
    columns: columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <>
      <Table className='overflow-hidden rounded-md'>
        {/* <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow
              key={group.id}
              hover={false}>
              {group.headers.map((header) => (
                <TableHead key={header.id}>
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader> */}

        <TableBody>
          {table.getRowModel().rows?.length ? (
            table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={row.getIsSelected() && 'selected'}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <tr
              data-slot='table-row'
              className={cn('')}>
              <td
                colSpan={columns.length}
                className='h-24 text-center text-muted-foreground'>
                {empty ?? 'No results.'}
              </td>
            </tr>
          )}
        </TableBody>
      </Table>

      {toDelete && (
        <DeleteResourceDialog
          resource={new Selector(toDelete)}
          open
          onOpenChange={(open) => !open && setToDelete(null)}
        />
      )}

      {toRestore && (
        <RestoreSnapshotDialog
          resource={new Selector(toRestore)}
          open
          onOpenChange={(open) => !open && setToRestore(null)}
        />
      )}

      {toMerge && (
        <MergeBranchDialog
          resource={new Selector(toMerge)}
          open
          onOpenChange={(open) => !open && setToMerge(null)}
        />
      )}
    </>
  );
};
