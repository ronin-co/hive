import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import clsx from 'clsx';
import type { ComponentProps, FunctionComponent, ReactNode } from 'react';

export const AlertDialog: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Root>
> = ({ ...props }) => {
  return (
    <AlertDialogPrimitive.Root
      data-slot='alert-dialog'
      {...props}
    />
  );
};

export const AlertDialogTrigger: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Trigger>
> = ({ ...props }) => {
  return (
    <AlertDialogPrimitive.Trigger
      data-slot='alert-dialog-trigger'
      {...props}
    />
  );
};

export const AlertDialogPortal: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Portal>
> = ({ ...props }) => {
  return (
    <AlertDialogPrimitive.Portal
      data-slot='alert-dialog-portal'
      {...props}
    />
  );
};

export const AlertDialogOverlay: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Overlay>
> = ({ className, ...props }) => {
  return (
    <AlertDialogPrimitive.Overlay
      data-slot='alert-dialog-overlay'
      className={clsx(
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/60 data-[state=closed]:animate-out data-[state=open]:animate-in dark:bg-black/90',
        className,
      )}
      {...props}
    />
  );
};

export const AlertDialogContent: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Content> & {
    className?: string;
    children?: ReactNode;
  }
> = ({ className, children, ...props }) => {
  return (
    <AlertDialogPortal data-slot='alert-dialog-portal'>
      <AlertDialogOverlay />

      <AlertDialogPrimitive.Content
        data-slot='alert-dialog-content'
        className={clsx(
          'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] rounded-xl border border-sidebar-border bg-muted p-0.5 duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in sm:max-w-md',
          className,
        )}
        {...props}>
        {children}
      </AlertDialogPrimitive.Content>
    </AlertDialogPortal>
  );
};

export const AlertDialogBody: FunctionComponent<ComponentProps<'div'>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <div
      className={clsx(
        'flex flex-col gap-6 rounded-[11px] border border-sidebar-border bg-background p-4 pb-16',
        className,
      )}
      {...props}>
      {children}
    </div>
  );
};

export const AlertDialogActions: FunctionComponent<ComponentProps<'div'>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <div
      className={clsx(
        'flex w-full flex-col-reverse gap-2 p-2 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}>
      {children}
    </div>
  );
};

export const AlertDialogHeader: FunctionComponent<ComponentProps<'div'>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <div
      data-slot='alert-dialog-header'
      className={clsx('mt-1 flex flex-col gap-3 text-center sm:text-left', className)}
      {...props}>
      {children}
    </div>
  );
};

export const AlertDialogFooter: FunctionComponent<ComponentProps<'div'>> = ({
  className,
  ...props
}) => {
  return (
    <div
      data-slot='alert-dialog-footer'
      className={clsx(
        'mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    />
  );
};

export const AlertDialogTitle: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Title>
> = ({ className, ...props }) => {
  return (
    <AlertDialogPrimitive.Title
      data-slot='alert-dialog-title'
      className={clsx('flex items-center gap-1.5 font-medium leading-none', className)}
      {...props}
    />
  );
};

export const AlertDialogDescription: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Description>
> = ({ className, ...props }) => {
  return (
    <AlertDialogPrimitive.Description asChild>
      <div
        data-slot='alert-dialog-description flex flex-col gap-1.5'
        className={clsx('w-5/6 text-muted-foreground text-sm', className)}
        {...props}
      />
    </AlertDialogPrimitive.Description>
  );
};

export const AlertDialogAction: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Action>
> = ({ ...props }) => {
  return (
    <AlertDialogPrimitive.Action
      data-slot='alert-dialog-action'
      {...props}
    />
  );
};

export const AlertDialogCancel: FunctionComponent<
  ComponentProps<typeof AlertDialogPrimitive.Cancel>
> = ({ ...props }) => {
  return (
    <AlertDialogPrimitive.Cancel
      data-slot='alert-dialog-cancel'
      {...props}
    />
  );
};
