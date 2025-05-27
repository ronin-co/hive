import { Sidebar } from '@/lib/ui/sidebar';
import type { FC, PropsWithChildren } from 'hono/jsx';

export const Layout: FC<PropsWithChildren<{ url: URL }>> = ({ children, url }) => (
  <html
    lang='en'
    class='bg-white dark:bg-black'>
    {/* biome-ignore lint/nursery/noHeadElement: Required. */}
    <head>
      <meta charset='UTF-8' />
      <meta
        name='viewport'
        content='width=device-width, initial-scale=1.0'
      />
      <script src='https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4' />

      <link
        rel='preconnect'
        href='https://fonts.googleapis.com'
      />

      <link
        rel='preconnect'
        href='https://fonts.gstatic.com'
        crossOrigin='anonymous'
      />

      <link
        href='https://fonts.googleapis.com/css2?family=Geist+Mono:wght@100..900&family=Geist:wght@100..900&family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap'
        rel='stylesheet'
      />
    </head>

    <body>
      <div class='flex h-screen w-screen overflow-hidden'>
        <div class='flex h-full w-72 flex-col'>
          <Sidebar url={url} />
        </div>

        <div class='flex h-full w-full flex-col overflow-hidden'>{children}</div>
      </div>
    </body>
  </html>
);
