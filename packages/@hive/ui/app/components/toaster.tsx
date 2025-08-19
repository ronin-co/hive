import { Toaster as Sonner, type ToasterProps } from 'sonner';

export const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme='system'
      position='top-right'
      icons={{
        success: null,
        error: null,
        info: null,
        warning: null,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--primary)',
          '--normal-border': 'var(--border)',
          '--initial-height': '64px',
        } as React.CSSProperties
      }
      swipeDirections={['top', 'right']}
      toastOptions={{
        className:
          'rounded-xl border bg-popover text-primary shadow-accent-foreground/5 shadow-lg flex flex-row items-start justify-between transition-all duration-200',
        style: {
          alignItems: 'start',
          borderRadius: '0.75rem',
          paddingLeft: '1rem',
          paddingRight: '0.75rem',
          paddingTop: '0.75rem',
          paddingBottom: '0.75rem',
        },
        descriptionClassName: 'text-muted-foreground!',
      }}
      {...props}
    />
  );
};
