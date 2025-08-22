import { Selector } from '@hive/sdk/selector';
import clsx from 'clsx';
import { CheckIcon } from 'lucide-react';
import { type FunctionComponent, useState } from 'react';
import { Button } from '@/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/command';
import {
  BranchIcon,
  ChevronUpDownIcon,
  DatabaseIcon,
  NamespaceIcon,
  SnapshotIcon,
} from '@/components/icon';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/popover';

export const ResourcePicker: FunctionComponent<{
  resources: Array<Selector>;
  defaultValue?: string;
  disabled?: boolean;
}> = ({ resources, defaultValue, disabled }) => {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<Selector | null>(
    defaultValue ? new Selector(defaultValue) : null,
  );

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant='outline'
          size='input'
          disabled={disabled}
          aria-expanded={open}>
          <span className='flex w-full items-center justify-between'>
            <span className='-ml-0.5 flex items-center gap-1.5'>
              {value?.type === 'namespace' && <NamespaceIcon size={20} />}
              {value?.type === 'database' && <DatabaseIcon size={20} />}
              {value?.type === 'snapshot' && <SnapshotIcon size={20} />}
              {value?.type === 'branch' && <BranchIcon size={20} />}

              <span className='truncate'>{value?.id}</span>
            </span>

            <ChevronUpDownIcon className='opacity-50' />
          </span>
        </Button>
      </PopoverTrigger>

      <PopoverContent className='p-0'>
        <Command>
          <CommandInput
            placeholder='Search...'
            className='h-9'
          />

          <CommandList>
            <CommandEmpty>No options found.</CommandEmpty>

            <CommandGroup>
              {resources.map((resource) => (
                <CommandItem
                  key={resource.key}
                  value={resource.key}
                  onSelect={(currentValue) => {
                    setValue(currentValue ? new Selector(currentValue) : null);
                    setOpen(false);
                  }}>
                  {resource.id}

                  <CheckIcon
                    className={clsx(
                      'ml-auto',
                      value?.key === resource.key ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
