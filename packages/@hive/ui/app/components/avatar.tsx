import * as AvatarPrimitive from '@radix-ui/react-avatar';

import clsx from 'clsx';
import type { FunctionComponent } from 'react';

export const Avatar: FunctionComponent<
  React.ComponentProps<typeof AvatarPrimitive.Root>
> = ({ className, ...props }) => (
  <AvatarPrimitive.Root
    data-slot='avatar'
    className={clsx(
      'relative flex size-8 shrink-0 overflow-hidden rounded-full',
      className,
    )}
    {...props}
  />
);

export const AvatarImage: FunctionComponent<
  React.ComponentProps<typeof AvatarPrimitive.Image>
> = ({ className, ...props }) => (
  <AvatarPrimitive.Image
    data-slot='avatar-image'
    className={clsx('aspect-square size-full', className)}
    {...props}
  />
);

export const AvatarFallback: FunctionComponent<
  React.ComponentProps<typeof AvatarPrimitive.Fallback>
> = ({ className, ...props }) => (
  <AvatarPrimitive.Fallback
    data-slot='avatar-fallback'
    className={clsx(
      'flex size-full items-center justify-center rounded-full bg-muted',
      className,
    )}
    {...props}
  />
);
