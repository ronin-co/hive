import clsx from 'clsx';
import { Command as CommandPrimitive } from 'cmdk';
import type { ComponentProps, FunctionComponent } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/dialog';
import { SearchIcon } from '@/components/icon';

export const Command: FunctionComponent<ComponentProps<typeof CommandPrimitive>> = ({
  className,
  ...props
}) => {
  return (
    <CommandPrimitive
      data-slot='command'
      className={clsx(
        'flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground',
        className,
      )}
      {...props}
    />
  );
};

export const CommandDialog: FunctionComponent<
  ComponentProps<typeof Dialog> & {
    title?: string;
    description?: string;
    className?: string;
    showCloseButton?: boolean;
  }
> = ({
  title = 'Command Palette',
  description = 'Search for a command to run...',
  children,
  className,
  showCloseButton = true,
  ...props
}) => {
  return (
    <Dialog {...props}>
      <DialogHeader className='sr-only'>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogContent className={clsx('overflow-hidden p-0', className)}>
        <Command className='**:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5'>
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  );
};

export const CommandInput: FunctionComponent<
  ComponentProps<typeof CommandPrimitive.Input>
> = ({ className, ...props }) => {
  return (
    <div
      data-slot='command-input-wrapper'
      className='flex h-9 items-center gap-2 border-b px-3'>
      <SearchIcon className='size-4 shrink-0 opacity-50' />

      <CommandPrimitive.Input
        data-slot='command-input'
        className={clsx(
          'flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-hidden placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
    </div>
  );
};

export const CommandList: FunctionComponent<
  ComponentProps<typeof CommandPrimitive.List>
> = ({ className, ...props }) => {
  return (
    <CommandPrimitive.List
      data-slot='command-list'
      className={clsx(
        'max-h-[300px] scroll-py-1 overflow-y-auto overflow-x-hidden',
        className,
      )}
      {...props}
    />
  );
};

export const CommandEmpty: FunctionComponent<
  ComponentProps<typeof CommandPrimitive.Empty>
> = ({ ...props }) => {
  return (
    <CommandPrimitive.Empty
      data-slot='command-empty'
      className='py-6 text-center text-sm'
      {...props}
    />
  );
};

export const CommandGroup: FunctionComponent<
  ComponentProps<typeof CommandPrimitive.Group>
> = ({ className, ...props }) => {
  return (
    <CommandPrimitive.Group
      data-slot='command-group'
      className={clsx(
        'overflow-hidden p-1 text-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:text-xs',
        className,
      )}
      {...props}
    />
  );
};

export const CommandSeparator: FunctionComponent<
  ComponentProps<typeof CommandPrimitive.Separator>
> = ({ className, ...props }) => {
  return (
    <CommandPrimitive.Separator
      data-slot='command-separator'
      className={clsx('-mx-1 h-px bg-sidebar-border', className)}
      {...props}
    />
  );
};

export const CommandItem: FunctionComponent<
  ComponentProps<typeof CommandPrimitive.Item>
> = ({ className, ...props }) => {
  return (
    <CommandPrimitive.Item
      data-slot='command-item'
      className={clsx(
        "data-[disabled=true]:opacity-50'size-'])]:size-4 relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden [&_svg:not([class*= data-[disabled=true]:pointer-events-none data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground [&_svg:not([class*='text-'])]:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
};

export const CommandShortcut: FunctionComponent<ComponentProps<'span'>> = ({
  className,
  ...props
}) => {
  return (
    <span
      data-slot='command-shortcut'
      className={clsx('ml-auto text-muted-foreground text-xs tracking-widest', className)}
      {...props}
    />
  );
};
