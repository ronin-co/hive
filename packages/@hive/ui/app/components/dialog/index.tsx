import * as DialogPrimitive from '@radix-ui/react-dialog';
import clsx from 'clsx';
import type { ComponentProps, FunctionComponent, ReactNode } from 'react';
import { Button } from '@/components/button';
import { CrossIcon } from '@/components/icon';

export const Dialog: FunctionComponent<ComponentProps<typeof DialogPrimitive.Root>> = ({
  ...props
}) => {
  return (
    <DialogPrimitive.Root
      data-slot='dialog'
      {...props}
    />
  );
};

export const DialogTrigger: FunctionComponent<
  ComponentProps<typeof DialogPrimitive.Trigger>
> = ({ ...props }) => {
  return (
    <DialogPrimitive.Trigger
      data-slot='dialog-trigger'
      {...props}
    />
  );
};

export const DialogPortal: FunctionComponent<
  ComponentProps<typeof DialogPrimitive.Portal>
> = ({ ...props }) => {
  return (
    <DialogPrimitive.Portal
      data-slot='dialog-portal'
      {...props}
    />
  );
};

export const DialogClose: FunctionComponent<
  ComponentProps<typeof DialogPrimitive.Close>
> = ({ ...props }) => {
  return (
    <DialogPrimitive.Close
      data-slot='dialog-close'
      {...props}
    />
  );
};

export const DialogOverlay: FunctionComponent<
  ComponentProps<typeof DialogPrimitive.Overlay>
> = ({ className, ...props }) => {
  return (
    <DialogPrimitive.Overlay
      data-slot='dialog-overlay'
      className={clsx(
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/60 data-[state=closed]:animate-out data-[state=open]:animate-in dark:bg-black/90',
        className,
      )}
      {...props}
    />
  );
};

export const DialogContent: FunctionComponent<
  ComponentProps<typeof DialogPrimitive.Content> & {
    className?: string;
    children?: ReactNode;
  }
> = ({ className, children, ...props }) => {
  return (
    <DialogPortal data-slot='dialog-portal'>
      <DialogOverlay />

      <DialogPrimitive.Content
        data-slot='dialog-content'
        className={clsx(
          'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] rounded-xl border border-sidebar-border bg-muted p-0.5 duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in sm:max-w-md',
          className,
        )}
        {...props}>
        {children}

        <div className='absolute top-4 right-4'>
          <DialogClose asChild>
            <Button
              variant='ghost'
              size='icon'>
              <CrossIcon />
            </Button>
          </DialogClose>
        </div>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
};

export const DialogBody: FunctionComponent<ComponentProps<'div'>> = ({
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

export const DialogActions: FunctionComponent<ComponentProps<'div'>> = ({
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

export const DialogHeader: FunctionComponent<ComponentProps<'div'>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <div
      data-slot='dialog-header'
      className={clsx('mt-1 flex flex-col gap-2 text-center sm:text-left', className)}
      {...props}>
      {children}
    </div>
  );
};

export const DialogFooter: FunctionComponent<ComponentProps<'div'>> = ({
  className,
  ...props
}) => {
  return (
    <div
      data-slot='dialog-footer'
      className={clsx(
        'mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    />
  );
};

export const DialogTitle: FunctionComponent<
  ComponentProps<typeof DialogPrimitive.Title>
> = ({ className, ...props }) => {
  return (
    <DialogPrimitive.Title
      data-slot='dialog-title'
      className={clsx('font-medium leading-none', className)}
      {...props}
    />
  );
};

export const DialogDescription: FunctionComponent<
  ComponentProps<typeof DialogPrimitive.Description>
> = ({ className, children, ...props }) => {
  return (
    <DialogPrimitive.Description
      data-slot='dialog-description'
      asChild
      {...props}>
      <div className={clsx('w-5/6 text-muted-foreground text-sm', className)}>
        {children}
      </div>
    </DialogPrimitive.Description>
  );
};
