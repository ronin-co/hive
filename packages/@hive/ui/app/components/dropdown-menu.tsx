import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import clsx from 'clsx';
import type { ComponentProps, FunctionComponent } from 'react';

export const DropdownMenu: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Root>
> = ({ ...props }) => (
  <DropdownMenuPrimitive.Root
    data-slot='dropdown-menu'
    {...props}
  />
);

export const DropdownMenuPortal: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Portal>
> = ({ ...props }) => (
  <DropdownMenuPrimitive.Portal
    data-slot='dropdown-menu-portal'
    {...props}
  />
);

export const DropdownMenuTrigger: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Trigger>
> = ({ ...props }) => (
  <DropdownMenuPrimitive.Trigger
    data-slot='dropdown-menu-trigger'
    {...props}
  />
);

export const DropdownMenuContent: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Content>
> = ({ className, sideOffset = 4, ...props }) => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      data-slot='dropdown-menu-content'
      sideOffset={sideOffset}
      className={clsx(
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-y-auto overflow-x-hidden rounded-lg border border-sidebar-border bg-popover p-1 text-popover-foreground shadow-accent-foreground/5 shadow-lg data-[state=closed]:animate-out data-[state=open]:animate-in',
        className,
      )}
      {...props}
    />
  </DropdownMenuPrimitive.Portal>
);

export const DropdownMenuGroup: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Group>
> = ({ ...props }) => (
  <DropdownMenuPrimitive.Group
    data-slot='dropdown-menu-group'
    className='flex flex-col gap-1'
    {...props}
  />
);

export const DropdownMenuItem: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Item> & {
    inset?: boolean;
    variant?: 'default' | 'destructive';
  }
> = ({ className, inset, variant = 'default', ...props }) => (
  <DropdownMenuPrimitive.Item
    data-slot='dropdown-menu-item'
    data-inset={inset}
    data-variant={variant}
    className={clsx(
      "data-[variant=destructive]:*:[svg]:!text-destructive dark:data-[variant=destructive]:focus:bg-destructive/20'size-'])]:size-4 relative flex cursor-pointer select-none items-center gap-1.5 rounded-[6px] px-2 py-1 text-sm outline-hidden [&_svg:not([class*= focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[inset]:pl-8 data-[variant=destructive]:text-destructive data-[disabled]:opacity-50 data-[variant=destructive]:focus:bg-destructive/5 data-[variant=destructive]:focus:text-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0",
      'text-muted-foreground transition-colors duration-200 hover:duration-0 active:scale-99',
      className,
    )}
    {...props}
  />
);

export const DropdownMenuCheckboxItem: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>
> = ({ className, children, checked, ...props }) => (
  <DropdownMenuPrimitive.CheckboxItem
    data-slot='dropdown-menu-checkbox-item'
    className={clsx(
      "data-[disabled]:opacity-50'size-'])]:size-4 relative flex cursor-default select-none items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden [&_svg:not([class*= focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
      'transition-colors duration-200 hover:duration-0 active:scale-99',
      className,
    )}
    checked={checked}
    {...props}>
    <span className='pointer-events-none absolute left-2 flex size-3.5 items-center justify-center'>
      <DropdownMenuPrimitive.ItemIndicator>
        {/* <CheckIcon className='size-4' /> */}
      </DropdownMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownMenuPrimitive.CheckboxItem>
);

export const DropdownMenuRadioGroup: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>
> = ({ ...props }) => (
  <DropdownMenuPrimitive.RadioGroup
    data-slot='dropdown-menu-radio-group'
    {...props}
  />
);

export const DropdownMenuRadioItem: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.RadioItem>
> = ({ className, children, ...props }) => (
  <DropdownMenuPrimitive.RadioItem
    data-slot='dropdown-menu-radio-item'
    className={clsx(
      "data-[disabled]:opacity-50'size-'])]:size-4 relative flex cursor-default select-none items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden [&_svg:not([class*= focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0",
      'transition-colors duration-200 hover:duration-0 active:scale-99',
      className,
    )}
    {...props}>
    <span className='pointer-events-none absolute left-2 flex size-3.5 items-center justify-center'>
      <DropdownMenuPrimitive.ItemIndicator>
        {/* <CircleIcon className='size-2 fill-current' /> */}
      </DropdownMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownMenuPrimitive.RadioItem>
);

export const DropdownMenuLabel: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Label> & {
    inset?: boolean;
  }
> = ({ className, inset, ...props }) => (
  <DropdownMenuPrimitive.Label
    data-slot='dropdown-menu-label'
    data-inset={inset}
    className={clsx('px-2 py-1.5 font-medium text-sm data-[inset]:pl-8', className)}
    {...props}
  />
);

export const DropdownMenuSeparator: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Separator>
> = ({ className, ...props }) => (
  <DropdownMenuPrimitive.Separator
    data-slot='dropdown-menu-separator'
    className={clsx('-mx-1 my-1 h-px bg-sidebar-border', className)}
    {...props}
  />
);

export const DropdownMenuShortcut: FunctionComponent<ComponentProps<'span'>> = ({
  className,
  ...props
}) => (
  <span
    data-slot='dropdown-menu-shortcut'
    className={clsx('ml-auto text-muted-foreground text-xs tracking-widest', className)}
    {...props}
  />
);

export const DropdownMenuSub: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.Sub>
> = ({ ...props }) => (
  <DropdownMenuPrimitive.Sub
    data-slot='dropdown-menu-sub'
    {...props}
  />
);

export const DropdownMenuSubTrigger: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
    inset?: boolean;
  }
> = ({ className, inset, children, ...props }) => (
  <DropdownMenuPrimitive.SubTrigger
    data-slot='dropdown-menu-sub-trigger'
    data-inset={inset}
    className={clsx(
      'flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-hidden focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent data-[inset]:pl-8 data-[state=open]:text-accent-foreground',
      'transition-colors duration-200 hover:duration-0 active:scale-99',
      className,
    )}
    {...props}>
    {children}
    {/* <ChevronRightIcon className='ml-auto size-4' /> */}
  </DropdownMenuPrimitive.SubTrigger>
);

export const DropdownMenuSubContent: FunctionComponent<
  ComponentProps<typeof DropdownMenuPrimitive.SubContent>
> = ({ className, ...props }) => (
  <DropdownMenuPrimitive.SubContent
    data-slot='dropdown-menu-sub-content'
    className={clsx(
      'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-hidden rounded-md border border-sidebar-border bg-popover p-1 text-popover-foreground shadow-lg data-[state=closed]:animate-out data-[state=open]:animate-in',
      className,
    )}
    {...props}
  />
);
