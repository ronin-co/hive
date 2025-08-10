import { Root } from '@radix-ui/react-label';
import clsx from 'clsx';
import type { FunctionComponent } from 'react';

export const Label: FunctionComponent<React.ComponentProps<typeof Root>> = ({
  className,
  ...props
}) => (
  <Root
    data-slot='label'
    className={clsx(
      'flex select-none items-center gap-2 font-medium text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-50 group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50',
      className,
    )}
    {...props}
  />
);
