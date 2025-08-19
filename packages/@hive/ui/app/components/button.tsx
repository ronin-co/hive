import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { FunctionComponent } from 'react';
import { cn } from '../utils/classes';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive cursor-pointer active:scale-99 duration-300 hover:duration-0 transition-all',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 focus-visible:ring-ring/50',
        destructive:
          'bg-destructive text-white shadow-xs hover:brightness-110 focus-visible:ring-destructive/30 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60',
        outline:
          'border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:bg-input/30 border-input dark:hover:bg-input/50 focus-visible:ring-ring/50',
        secondary:
          'bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80 focus-visible:ring-ring/50',
        ghost:
          'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50 focus-visible:ring-ring/50',
        link: 'text-primary underline-offset-4 hover:underline',
        sidebar:
          'bg-transparent text-sidebar-foreground hover:text-sidebar-accent-foreground focus-visible:ring-sidebar-ring group-hover/item:text-sidebar-accent-foreground',
      },
      size: {
        xxs: 'rounded-sm h-6 text-xs gap-1 px-1.5',
        xs: 'rounded-md h-7 text-xs gap-1 px-2',
        sm: 'rounded-md gap-1.5 px-3 py-1 has-[>svg]:px-2 [&_svg]:size-4.5',
        default:
          'rounded-md px-4 py-1.5 gap-1.5 has-[>svg]:pl-2.5 has-[>svg]:pr-3 [&_svg]:size-4.5',
        input: 'rounded-md px-3 py-2 gap-1.5 has-[>svg]:pl-2.5 [&_svg]:size-4.5',
        lg: 'rounded-md h-10 gap-2 px-6 has-[>svg]:px-4',
        icon: 'rounded-md size-6',
        sidebar: 'rounded-l-md pl-2 pr-1',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export const Button: FunctionComponent<
  React.ComponentProps<'button'> &
    VariantProps<typeof buttonVariants> & {
      asChild?: boolean;
    }
> = ({ className, variant, size, asChild = false, ...props }) => {
  const Comp = asChild ? Slot : 'button';

  return (
    <Comp
      data-slot='button'
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
};
