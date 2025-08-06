import type { Child, FC } from 'hono/jsx';
import { Heading } from '@/components/heading';

export const Section: FC<{
  children?: Child;
  title?: Child;
}> = ({ children, title }) => (
  <div class='flex flex-col gap-6'>
    {title && <Heading>{title}</Heading>}

    {children}
  </div>
);
