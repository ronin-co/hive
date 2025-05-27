import type { FC, PropsWithChildren } from 'hono/jsx';

export const Link: FC<PropsWithChildren<{ href: string; arrow?: boolean }>> = ({
  children,
  href,
  arrow = true,
}) => {
  return (
    <a
      class='group inline-flex flex-row items-center gap-2 font-medium text-neutral-900 transition duration-300 hover:duration-0 dark:text-neutral-100'
      href={href}>
      {children}

      {arrow && (
        <svg
          aria-hidden='true'
          xmlns='http://www.w3.org/2000/svg'
          width='14'
          height='14'
          viewBox='0 0 24 24'
          class='-translate-x-1 opacity-0 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-hover:duration-0'
          fill='none'>
          <path
            d='M10 3H9.5V3C8.10547 3 7.40821 3 6.83277 3.13815C5.00453 3.57707 3.57707 5.00453 3.13815 6.83277C3 7.40821 3 8.10547 3 9.5V13C3 15.8003 3 17.2004 3.54497 18.27C4.02433 19.2108 4.78924 19.9757 5.73005 20.455C6.79961 21 8.19974 21 11 21H14.5C15.8945 21 16.5918 21 17.1672 20.8618C18.9955 20.4229 20.4229 18.9955 20.8618 17.1672C21 16.5918 21 15.8945 21 14.5V14.5V14M12 12L21 3M21 3H15M21 3V9'
            stroke='currentColor'
            stroke-width='2.5'
            stroke-linecap='round'
            stroke-linejoin='round'
          />
        </svg>
      )}
    </a>
  );
};
