import clsx from 'clsx';
import type { ComponentProps, FunctionComponent } from 'react';
import { cn } from '../utils/classes';

export const Table: FunctionComponent<ComponentProps<'table'>> = ({
  className,
  ...props
}) => {
  return (
    <div
      data-slot='table-container'
      className='relative w-full overflow-x-auto'>
      <table
        data-slot='table'
        className={clsx('w-full caption-bottom text-sm', className)}
        {...props}
      />
    </div>
  );
};

export const TableHeader: FunctionComponent<ComponentProps<'thead'>> = ({
  className,
  ...props
}) => {
  return (
    <thead
      data-slot='table-header'
      className={clsx('[&_tr]:border-b', className)}
      {...props}
    />
  );
};

export const TableBody: FunctionComponent<ComponentProps<'tbody'>> = ({
  className,
  ...props
}) => {
  return (
    <tbody
      data-slot='table-body'
      className={clsx('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
};

export const TableFooter: FunctionComponent<ComponentProps<'tfoot'>> = ({
  className,
  ...props
}) => {
  return (
    <tfoot
      data-slot='table-footer'
      className={clsx(
        'border-t bg-muted/50 font-medium [&>tr]:last:border-b-0',
        className,
      )}
      {...props}
    />
  );
};

export const TableRow: FunctionComponent<ComponentProps<'tr'> & { hover?: boolean }> = ({
  className,
  hover = true,
  ...props
}) => {
  return (
    <tr
      data-slot='table-row'
      className={cn(
        'border-b transition-colors data-[state=selected]:bg-muted',
        {
          'hover:bg-muted/50': hover,
        },
        className,
      )}
      {...props}
    />
  );
};

export const TableHead: FunctionComponent<ComponentProps<'th'>> = ({
  className,
  ...props
}) => {
  return (
    <th
      data-slot='table-head'
      className={clsx(
        'whitespace-nowrap px-3 py-2 text-left align-middle font-medium text-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        className,
      )}
      {...props}
    />
  );
};

export const TableCell: FunctionComponent<ComponentProps<'td'>> = ({
  className,
  ...props
}) => {
  return (
    <td
      data-slot='table-cell'
      className={clsx(
        'whitespace-nowrap p-3 align-middle [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        className,
      )}
      {...props}
    />
  );
};

export const TableCaption: FunctionComponent<ComponentProps<'caption'>> = ({
  className,
  ...props
}) => {
  return (
    <caption
      data-slot='table-caption'
      className={clsx('mt-4 text-muted-foreground text-sm', className)}
      {...props}
    />
  );
};
