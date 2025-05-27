import { Heading } from '@/lib/ui/heading';
import type { Child, FC } from 'hono/jsx';

export const Section: FC<{
  children?: Child;
  title?: Child;
}> = ({ children, title }) => (
  <div class='flex flex-col gap-6 py-2'>
    {title && <Heading>{title}</Heading>}

    {children}
  </div>
);
