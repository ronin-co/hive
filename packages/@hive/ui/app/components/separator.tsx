import * as SeparatorPrimitive from '@radix-ui/react-separator';
import clsx from 'clsx';
import type { FunctionComponent } from 'react';

export const Separator: FunctionComponent<
  React.ComponentProps<typeof SeparatorPrimitive.Root>
> = ({ className, orientation = 'horizontal', decorative = true, ...props }) => (
  <SeparatorPrimitive.Root
    data-slot='separator'
    decorative={decorative}
    orientation={orientation}
    className={clsx(
      'shrink-0 bg-sidebar-border data-[orientation=horizontal]:h-px data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-px',
      className,
    )}
    {...props}
  />
);
