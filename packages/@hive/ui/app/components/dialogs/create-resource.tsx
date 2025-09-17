import { parseApiResponse } from '@hive/api/response';
import { ResourceExistsError } from '@hive/sdk/errors';
import { Selector } from '@hive/sdk/selector';
import { zodResolver } from '@hookform/resolvers/zod';
import type { FunctionComponent, ReactNode } from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useSWRConfig } from 'swr';
import z from 'zod';
import { Button } from '@/components/button';
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/form';
import { FormBody } from '@/components/form/body';
import { LinkIcon, ResourceIcon } from '@/components/icon';
import { Input } from '@/components/input';
import { ResourcePicker } from '@/components/resource-picker';
import { RESOURCE_SINGULAR } from '@/utils/resource';

const TITLE = new Map<Selector['type'], string>([
  ['namespace', 'Create new Namespace'],
  ['database', 'Create new Database'],
  ['branch', 'Create new Branch'],
  ['snapshot', 'Create new Snapshot'],
]);

const DESCRIPTION = new Map<Selector['type'], string>([
  ['namespace', 'Create a new, empty Namespace.'],
  ['database', 'Create a new, fresh Database. Available immediately.'],
  [
    'branch',
    'Create a copy of a Database, which can be edited separately. Changes can then be applied to the original Database.',
  ],
  ['snapshot', 'Create an isolated read-only copy of a Database.'],
]);

const TOAST_TITLE = new Map<Selector['type'], string>([
  ['namespace', 'Namespace Created'],
  ['database', 'Database Created'],
  ['branch', 'Branch Created'],
  ['snapshot', 'Snapshot Created'],
]);

const TOAST_DESCRIPTION = new Map<Selector['type'], string>([
  ['namespace', 'The new Namespace has been created successfully.'],
  ['database', 'The new Database is accessible immediately.'],
  ['branch', 'The new Branch is accessible immediately.'],
  ['snapshot', 'The new Snapshot has been stored.'],
]);

const ID_PLACEHOLDER = new Map<Selector['type'], string>([
  ['namespace', 'projects'],
  ['database', 'my-database'],
  ['branch', 'report-migration'],
  ['snapshot', 'pre-migration'],
]);

const BUTTON_TEXT = new Map<Selector['type'], string>([
  ['namespace', 'Create Namespace'],
  ['database', 'Create Database'],
  ['branch', 'Create Branch'],
  ['snapshot', 'Create Snapshot'],
]);

const schema = z.object({
  id: z.string().min(1),
});

export const CreateResourceDialog: FunctionComponent<{
  parent: Selector | null;
  type: Selector['type'];
  children?: ReactNode | null | undefined;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}> = ({ parent, type, children, open: controlledOpen, onOpenChange }) => {
  const navigate = useNavigate();
  const { mutate } = useSWRConfig();

  const [internalOpen, setInternalOpen] = useState(false);

  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;

  const form = useForm<z.input<typeof schema>>({
    // biome-ignore lint/suspicious/noExplicitAny: Required while zod v4 implementation is not yet supported.
    resolver: zodResolver(schema as any),
    defaultValues: {
      id: '',
    },
  });

  const onSubmit = async (data: z.input<typeof schema>) => {
    const resource = new Selector({ type, id: data.id, parent });

    await fetch('/api/v1/resources', {
      method: 'POST',
      body: JSON.stringify({
        resource: resource.key,
        contents:
          parent?.type === 'database' ||
          parent?.type === 'snapshot' ||
          parent?.type === 'branch'
            ? parent.key
            : undefined,
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    })
      .then(parseApiResponse)
      .then(() => {
        toast.success(TOAST_TITLE.get(resource.type)!, {
          description: TOAST_DESCRIPTION.get(resource.type)!,
          action: (
            <Button
              variant='default'
              size='xxs'
              onClick={() => {
                navigate(`/resources/${resource.key}`);
              }}>
              Open
              <LinkIcon size={16} />
            </Button>
          ),
        });

        // Mutate client-side Resource lists.
        mutate('/api/resources');
        if (parent) mutate(`/api/resources/${parent.key}/resources`);

        navigate(window.location.pathname);

        setOpen(false);
        form.reset();
      })
      .catch((err) => {
        if (err instanceof ResourceExistsError) {
          form.setError('id', {
            message: 'Name is already in use',
          });
        } else {
          toast.error(`Error Creating ${RESOURCE_SINGULAR.get(type)}`, {
            description:
              import.meta.env.DEV && err instanceof Error
                ? err.message
                : `An unexpected error occurred while creating the ${RESOURCE_SINGULAR.get(type)}. Please try again.`,
            duration: 60_000,
          });
        }
      });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) form.reset();

        setOpen(open);
      }}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}

      <DialogContent className='sm:max-w-[425px]'>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className='contents'>
            <DialogBody>
              <DialogHeader>
                <DialogTitle className='flex items-center gap-1.5'>
                  <ResourceIcon
                    type={type}
                    size={20}
                  />
                  <span>{TITLE.get(type)}</span>
                </DialogTitle>

                <DialogDescription>{DESCRIPTION.get(type)}</DialogDescription>
              </DialogHeader>

              <FormBody>
                <FormField
                  control={form.control}
                  name='id'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New {RESOURCE_SINGULAR.get(type)} Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder={ID_PLACEHOLDER.get(type)}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {parent && (
                  <FormItem>
                    <FormLabel>
                      {type === 'namespace' || type === 'database' ? 'Parent' : 'Source'}
                    </FormLabel>

                    <FormControl>
                      <ResourcePicker
                        resources={[parent]}
                        defaultValue={parent.key}
                        disabled={true}
                      />
                    </FormControl>
                  </FormItem>
                )}
              </FormBody>
            </DialogBody>

            <DialogActions>
              <DialogClose asChild>
                <Button variant='outline'>Cancel</Button>
              </DialogClose>

              <Button type='submit'>{BUTTON_TEXT.get(type)}</Button>
            </DialogActions>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
