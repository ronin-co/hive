import * as CollapsiblePrimitive from '@radix-ui/react-collapsible';
import type { FunctionComponent } from 'react';

export const Collapsible: FunctionComponent<
  React.ComponentProps<typeof CollapsiblePrimitive.Root>
> = ({ ...props }) => (
  <CollapsiblePrimitive.Root
    data-slot='collapsible'
    {...props}
  />
);

export const CollapsibleTrigger: FunctionComponent<
  React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>
> = ({ ...props }) => (
  <CollapsiblePrimitive.CollapsibleTrigger
    data-slot='collapsible-trigger'
    {...props}
  />
);

export const CollapsibleContent: FunctionComponent<
  React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>
> = ({ ...props }) => (
  <CollapsiblePrimitive.CollapsibleContent
    data-slot='collapsible-content'
    {...props}
  />
);
