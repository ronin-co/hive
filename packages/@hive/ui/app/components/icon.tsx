import type { FunctionComponent } from 'react';

interface IconProps {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

interface FilledIconProps extends IconProps {
  size?: number;
  strokeWidth?: number;
  fill?: boolean;
}

export const FilterIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M3 6H21M6 12H18M10 18H14'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
    />
  </svg>
);

export const PlusIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M5 12H12M19 12H12M12 12V5M12 12V19'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const OverviewIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'>
      <path
        d='M10 4C10 3.44772 10.4477 3 11 3H20C20.5523 3 21 3.44772 21 4C21 4.55228 20.5523 5 20 5H11C10.4477 5 10 4.55228 10 4Z'
        fill='currentColor'
      />
      <path
        d='M15 8C15 7.44772 15.4477 7 16 7H20C20.5523 7 21 7.44772 21 8C21 8.55229 20.5523 9 20 9H16C15.4477 9 15 8.55229 15 8Z'
        fill='currentColor'
      />
      <path
        d='M3.25503 10.3073C2.69455 8.72188 4.22189 7.19455 5.80728 7.75503L14.6209 10.8709C16.0078 11.3612 16.4087 13.1305 15.3685 14.1707L13.2267 16.3125L17.2071 20.2929C17.5976 20.6834 17.5976 21.3166 17.2071 21.7071C16.8166 22.0976 16.1834 22.0976 15.7929 21.7071L11.8125 17.7267L9.67072 19.8685C8.63055 20.9087 6.86117 20.5078 6.37087 19.1209L3.25503 10.3073Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'>
      <path
        d='M11.8125 16.3125L14.6614 13.4636C15.1815 12.9435 14.981 12.0588 14.2876 11.8137L5.47398 8.69785C4.68128 8.41761 3.91761 9.18128 4.19785 9.97398L7.31369 18.7876C7.55884 19.481 8.44353 19.6815 8.96361 19.1614L11.8125 16.3125ZM11.8125 16.3125L16.5 21'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M20 4H11'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M20 8H16'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const ExploreIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'>
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M15.0039 5C11.1379 5 8.00391 8.13401 8.00391 12C8.00391 15.866 11.1379 19 15.0039 19C16.5752 19 18.0256 18.4823 19.1938 17.6081L21.2929 19.7071C21.6834 20.0976 22.3166 20.0976 22.7071 19.7071C23.0976 19.3166 23.0976 18.6834 22.7071 18.2929L20.6086 16.1944C21.4848 15.0254 22.0039 13.5733 22.0039 12C22.0039 8.13401 18.8699 5 15.0039 5ZM15 9C13.3431 9 12 10.3431 12 12C12 12.5523 11.5523 13 11 13C10.4477 13 10 12.5523 10 12C10 9.23858 12.2386 7 15 7C15.5523 7 16 7.44772 16 8C16 8.55228 15.5523 9 15 9Z'
        fill='currentColor'
      />
      <path
        d='M2.00391 7C2.00391 6.44772 2.45162 6 3.00391 6H6.00391C6.55619 6 7.00391 6.44772 7.00391 7C7.00391 7.55228 6.55619 8 6.00391 8H3.00391C2.45162 8 2.00391 7.55228 2.00391 7Z'
        fill='currentColor'
      />
      <path
        d='M2.00391 12C2.00391 11.4477 2.45162 11 3.00391 11H5.00391C5.55619 11 6.00391 11.4477 6.00391 12C6.00391 12.5523 5.55619 13 5.00391 13H3.00391C2.45162 13 2.00391 12.5523 2.00391 12Z'
        fill='currentColor'
      />
      <path
        d='M3.00391 16C2.45162 16 2.00391 16.4477 2.00391 17C2.00391 17.5523 2.45162 18 3.00391 18H6.00391C6.55619 18 7.00391 17.5523 7.00391 17C7.00391 16.4477 6.55619 16 6.00391 16H3.00391Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        d='M21.0039 12C21.0039 15.3137 18.3176 18 15.0039 18C11.6902 18 9.00391 15.3137 9.00391 12C9.00391 8.68629 11.6902 6 15.0039 6C18.3176 6 21.0039 8.68629 21.0039 12Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M3.00391 12H5.00391'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M3.00391 7H6.00391'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M3.00391 17H6.00391'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M19.5 16.5L22 19'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const SchemaIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
  className,
}) => (
  <svg
    aria-hidden='true'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    className={className}>
    <path
      d='M12 9L12 22M2 9H22M2 15H22M10 22H14C16.8003 22 18.2004 22 19.27 21.455C20.2108 20.9757 20.9757 20.2108 21.455 19.27C22 18.2004 22 16.8003 22 14V10C22 7.19974 22 5.79961 21.455 4.73005C20.9757 3.78924 20.2108 3.02433 19.27 2.54497C18.2004 2 16.8003 2 14 2H10C7.19974 2 5.79961 2 4.73005 2.54497C3.78924 3.02433 3.02433 3.78924 2.54497 4.73005C2 5.79961 2 7.19974 2 10V14C2 16.8003 2 18.2004 2.54497 19.27C3.02433 20.2108 3.78924 20.9757 4.73005 21.455C5.79961 22 7.19974 22 10 22Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const DatabaseIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
  className,
}) =>
  fill ? (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M20 5.5C20 4.74631 19.5695 4.16346 19.0951 3.76283C18.616 3.35829 17.982 3.03902 17.2861 2.79049C15.8856 2.29032 14.0166 2 12 2C9.98341 2 8.1144 2.29032 6.71392 2.79049C6.01803 3.03902 5.38405 3.35829 4.90494 3.76283C4.43048 4.16346 4 4.74631 4 5.5V10C4 10.7537 4.43048 11.3365 4.90494 11.7372C5.38405 12.1417 6.01803 12.461 6.71392 12.7095C8.1144 13.2097 9.98341 13.5 12 13.5C14.0166 13.5 15.8856 13.2097 17.2861 12.7095C17.982 12.461 18.616 12.1417 19.0951 11.7372C19.5695 11.3365 20 10.7537 20 10V5.5ZM6.19525 5.29094C6.07042 5.39634 6.02321 5.46681 6.00633 5.5C6.02321 5.53319 6.07042 5.60366 6.19525 5.70906C6.42458 5.9027 6.81573 6.12215 7.38659 6.32603C8.5196 6.73067 10.1506 7 12 7C13.8494 7 15.4804 6.73067 16.6134 6.32603C17.1843 6.12215 17.5754 5.9027 17.8048 5.70906C17.9296 5.60366 17.9768 5.53319 17.9937 5.5C17.9768 5.46681 17.9296 5.39634 17.8048 5.29094C17.5754 5.0973 17.1843 4.87785 16.6134 4.67397C15.4804 4.26933 13.8494 4 12 4C10.1506 4 8.5196 4.26933 7.38659 4.67397C6.81573 4.87785 6.42458 5.0973 6.19525 5.29094Z'
        fill='currentColor'
      />
      <path
        d='M17.9588 14.593C18.6396 14.3498 19.3587 14.0201 20 13.5638V18.5C20 19.2537 19.5695 19.8365 19.0951 20.2372C18.616 20.6417 17.982 20.961 17.2861 21.2095C15.8856 21.7097 14.0166 22 12 22C9.98341 22 8.1144 21.7097 6.71392 21.2095C6.01803 20.961 5.38405 20.6417 4.90494 20.2372C4.43048 19.8365 4 19.2537 4 18.5V13.5638C4.6413 14.0201 5.3604 14.3498 6.04124 14.593C7.70922 15.1887 9.81624 15.5 12 15.5C14.1838 15.5 16.2908 15.1887 17.9588 14.593Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        d='M19 5.5C19 6.88071 15.866 8 12 8C8.13401 8 5 6.88071 5 5.5M19 5.5C19 4.11929 15.866 3 12 3C8.13401 3 5 4.11929 5 5.5M19 5.5V18.5C19 19.8807 15.866 21 12 21C8.13401 21 5 19.8807 5 18.5V5.5M19 12C19 13.3807 15.866 14.5 12 14.5C8.13401 14.5 5 13.3807 5 12'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const ReplaceIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 3,
}) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    className='p-0.5'
    fill='none'>
    <path
      d='M2 20H4.25227C5.59228 20 6.26228 20 6.81969 19.7658C7.31151 19.5592 7.73933 19.2251 8.05907 18.7981C8.42146 18.3142 8.58396 17.6642 8.90896 16.3642L11.091 7.63583C11.416 6.33583 11.5785 5.68584 11.9409 5.20187C12.2607 4.77485 12.6885 4.44082 13.1803 4.23419C13.7377 4 14.4077 4 15.7477 4H22M22 4L19 1M22 4L19 7M2 4H8M22 20L19 23M22 20L19 17M22 20H12'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const DownloadIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M14 2.5V4.80003C14 5.92013 14 6.48019 14.218 6.90801C14.4097 7.28433 14.7157 7.5903 15.092 7.78204C15.5198 8.00003 16.0799 8.00003 17.2 8.00003H19.5M12 11V17M12 17L14.5 14.5M12 17L9.5 14.5M20 10.3137V14C20 16.8003 20 18.2004 19.455 19.27C18.9757 20.2108 18.2108 20.9757 17.27 21.455C16.2004 22 14.8003 22 12 22V22C9.19974 22 7.79961 22 6.73005 21.455C5.78924 20.9757 5.02433 20.2108 4.54497 19.27C4 18.2004 4 16.8003 4 14V9.77817C4 7.18697 4 5.89136 4.46859 4.88663C4.96536 3.82147 5.82147 2.96536 6.88663 2.46859C7.89136 2 9.18697 2 11.7782 2V2C12.9105 2 13.4766 2 14.0113 2.11855C14.5806 2.24479 15.1235 2.46965 15.6153 2.78296C16.0772 3.07721 16.4775 3.47753 17.2782 4.27817L17.6569 4.65685C18.5216 5.52161 18.954 5.95399 19.2632 6.45858C19.5373 6.90594 19.7394 7.39366 19.8618 7.90384C20 8.47928 20 9.09076 20 10.3137Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const JsonIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M9.00002 22H7.19993C6.07983 22 5.51978 22 5.09195 21.782C4.71563 21.5903 4.40967 21.2843 4.21792 20.908C3.99993 20.4802 3.99993 19.9201 3.99993 18.8V17.651C3.99993 16.6726 3.99993 16.1835 3.88941 15.7231C3.79142 15.3149 3.6298 14.9248 3.41048 14.5669C3.16311 14.1632 2.8172 13.8173 2.12538 13.1255L0.999878 12L2.12538 10.8745C2.8172 10.1827 3.16311 9.83682 3.41048 9.43315C3.6298 9.07526 3.79142 8.68508 3.88941 8.27693C3.99993 7.81657 3.99993 7.32739 3.99993 6.34901V5.19999C3.99993 4.07988 3.99993 3.51983 4.21792 3.09201C4.40967 2.71569 4.71563 2.40972 5.09195 2.21798C5.51978 1.99999 6.07984 1.99999 7.19997 1.99999C7.83583 2 8.44606 2 9.00002 2.00001M15 2.00001C15.5524 2 16.1632 1.99999 16.8 1.99999C17.9202 1.99999 18.4802 2 18.9081 2.21798C19.2844 2.40973 19.5903 2.71569 19.7821 3.09201C20.0001 3.51984 20.0001 4.07989 20.0001 5.20001V6.34901C20.0001 7.32738 20.0001 7.81657 20.1106 8.27693C20.2086 8.68508 20.3702 9.07526 20.5895 9.43315C20.8369 9.83682 21.1828 10.1827 21.8746 10.8745L23.0001 12L21.8746 13.1255C21.1828 13.8173 20.8369 14.1632 20.5895 14.5669C20.3702 14.9248 20.2086 15.3149 20.1106 15.7231C20.0001 16.1835 20.0001 16.6726 20.0001 17.651V18.8C20.0001 19.9201 20.0001 20.4802 19.7821 20.908C19.5903 21.2843 19.2844 21.5903 18.9081 21.782C18.4802 22 17.9202 22 16.8001 22H15M12.5 7C12.5 7.27614 12.2761 7.5 12 7.5C11.7239 7.5 11.5 7.27614 11.5 7M12.5 7C12.5 6.72386 12.2761 6.5 12 6.5C11.7239 6.5 11.5 6.72386 11.5 7M12.5 7H11.5M12.5 12C12.5 12.2761 12.2761 12.5 12 12.5C11.7239 12.5 11.5 12.2761 11.5 12M12.5 12C12.5 11.7239 12.2761 11.5 12 11.5C11.7239 11.5 11.5 11.7239 11.5 12M12.5 12H11.5M12.5 17C12.5 17.2761 12.2761 17.5 12 17.5C11.7239 17.5 11.5 17.2761 11.5 17M12.5 17C12.5 16.7239 12.2761 16.5 12 16.5C11.7239 16.5 11.5 16.7239 11.5 17M12.5 17H11.5'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const EditIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M15 5C15 7.20914 16.7909 9 19 9M4 20L4.61997 16.9002C4.76122 16.1939 4.83185 15.8407 4.96101 15.5114C5.07566 15.2192 5.22432 14.9414 5.40392 14.6839C5.60627 14.3937 5.86092 14.1391 6.37023 13.6298L16.0001 3.99998C16.5454 3.45476 16.818 3.18215 17.1121 3.03641C17.6716 2.75911 18.3286 2.75912 18.8882 3.03643C19.1823 3.18217 19.4549 3.45479 20.0001 4.00003V4.00003C20.5453 4.54525 20.8179 4.81786 20.9636 5.11194C21.2409 5.67151 21.2409 6.32848 20.9636 6.88804C20.8179 7.18212 20.5453 7.45472 20.0001 7.99994L10.3702 17.6298C9.86091 18.1391 9.60626 18.3937 9.31613 18.5961C9.05861 18.7757 8.78084 18.9243 8.48856 19.039C8.15927 19.1681 7.80613 19.2388 7.09987 19.38L4 20Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const HomeIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        d='M13.6996 3.45488C12.6758 2.75104 11.3242 2.75104 10.3004 3.45488L4.30041 7.57988C3.48635 8.13954 3 9.06411 3 10.052V17.9999C3 19.6568 4.34315 20.9999 6 20.9999H8.5C9.05228 20.9999 9.5 20.5522 9.5 19.9999V16.4999C9.5 15.1192 10.6193 13.9999 12 13.9999C13.3807 13.9999 14.5 15.1192 14.5 16.4999V19.9999C14.5 20.5522 14.9477 20.9999 15.5 20.9999H18C19.6569 20.9999 21 19.6568 21 17.9999V10.052C21 9.06411 20.5136 8.13954 19.6996 7.57988L13.6996 3.45488Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        d='M9.5 16.5V20H6C4.89543 20 4 19.1046 4 18V10.0521C4 9.39347 4.32423 8.77709 4.86694 8.40398L10.8669 4.27898C11.5494 3.80976 12.4506 3.80976 13.1331 4.27898L19.1331 8.40398C19.6758 8.77709 20 9.39347 20 10.0521V18C20 19.1046 19.1046 20 18 20H14.5V16.5C14.5 15.1193 13.3807 14 12 14C10.6193 14 9.5 15.1193 9.5 16.5Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const ServerIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M8.75007 12C8.75007 10.9229 8.80774 9.887 8.91395 8.91402C9.88698 8.8078 10.9229 8.75012 12.0002 8.75012C13.0773 8.75012 14.1132 8.8078 15.0862 8.91401C15.1924 9.88698 15.2501 10.9229 15.2501 12C15.2501 13.0772 15.1924 14.1132 15.0862 15.0862C14.1132 15.1925 13.0773 15.2501 12.0002 15.2501C10.923 15.2501 9.887 15.1924 8.91397 15.0862C8.80775 14.1132 8.75007 13.0772 8.75007 12ZM7.25007 12C7.25007 11.0113 7.2964 10.0491 7.38417 9.12921C6.29204 9.31936 5.31042 9.57395 4.47829 9.87654C3.53072 10.2211 2.81667 10.6137 2.35353 11.0119C1.88796 11.4121 1.75016 11.7487 1.75016 12.0001C1.75016 12.2516 1.88796 12.5881 2.35353 12.9884C2.81667 13.3866 3.53072 13.7791 4.47829 14.1237C5.31043 14.4263 6.29205 14.6809 7.38419 14.871C7.29641 13.9511 7.25007 12.9888 7.25007 12ZM3.96567 8.46685C5.00483 8.08898 6.22861 7.78632 7.57728 7.57737C7.78623 6.22862 8.0889 5.00476 8.4668 3.96555C8.8266 2.97609 9.26745 2.11818 9.78894 1.47766C5.62615 2.348 2.34792 5.62628 1.47766 9.7891C2.11819 9.26757 2.97615 8.82668 3.96567 8.46685ZM14.2112 1.47766C14.7327 2.11818 15.1735 2.97609 15.5333 3.96555C15.9112 5.00475 16.2139 6.2286 16.4228 7.57735C17.7716 7.78629 18.9954 8.08896 20.0346 8.46685C21.0241 8.82664 21.8819 9.26747 22.5224 9.78892C21.6521 5.62619 18.3739 2.34799 14.2112 1.47766ZM22.5224 14.2114C21.8819 14.7328 21.024 15.1736 20.0346 15.5334C18.9954 15.9113 17.7716 16.214 16.4228 16.4229C16.2139 17.7716 15.9112 18.9954 15.5333 20.0345C15.1735 21.024 14.7327 21.8819 14.2112 22.5224C18.3739 21.6521 21.652 18.374 22.5224 14.2114ZM9.78894 22.5224C9.26745 21.8819 8.8266 21.024 8.4668 20.0345C8.08892 18.9953 7.78626 17.7716 7.57731 16.4229C6.22863 16.2139 5.00484 15.9113 3.96567 15.5334C2.97618 15.1736 2.11824 14.7327 1.47771 14.2112C2.34804 18.3739 5.62623 21.6521 9.78894 22.5224ZM12.0002 7.25012C11.0114 7.25012 10.0491 7.29646 9.12911 7.38425C9.31927 6.29204 9.57387 5.31034 9.87649 4.47816C10.2211 3.53059 10.6136 2.81654 11.0118 2.3534C11.4121 1.88783 11.7486 1.75003 12.0001 1.75003C12.2515 1.75003 12.5881 1.88783 12.9883 2.3534C13.3865 2.81654 13.7791 3.53059 14.1237 4.47816C14.4263 5.31034 14.6809 6.29203 14.871 7.38423C13.9511 7.29646 12.9889 7.25012 12.0002 7.25012ZM16.7501 12C16.7501 11.0113 16.7037 10.0491 16.616 9.12917C17.7082 9.31933 18.6898 9.57393 19.522 9.87654C20.4696 10.2211 21.1836 10.6137 21.6468 11.0119C22.1124 11.4121 22.2502 11.7487 22.2502 12.0001C22.2502 12.2516 22.1124 12.5881 21.6468 12.9884C21.1836 13.3866 20.4696 13.7791 19.522 14.1237C18.6898 14.4263 17.7082 14.6809 16.6159 14.8711C16.7037 13.9511 16.7501 12.9888 16.7501 12ZM12.0002 16.7501C12.9889 16.7501 13.9511 16.7038 14.871 16.616C14.6808 17.7081 14.4262 18.6898 14.1237 19.5219C13.7791 20.4695 13.3865 21.1835 12.9883 21.6467C12.5881 22.1122 12.2515 22.25 12.0001 22.25C11.7486 22.25 11.4121 22.1122 11.0118 21.6467C10.6136 21.1835 10.2211 20.4695 9.87649 19.5219C9.57389 18.6898 9.3193 17.7081 9.12915 16.616C10.0491 16.7038 11.0114 16.7501 12.0002 16.7501Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        d='M22 12C22 17.5228 17.5228 22 12 22M22 12C22 6.47715 17.5228 2 12 2M22 12C22 9.79086 17.5228 8 12 8C6.47715 8 2 9.79086 2 12M22 12C22 14.2091 17.5228 16 12 16C6.47715 16 2 14.2091 2 12M12 22C6.47715 22 2 17.5228 2 12M12 22C14.2091 22 16 17.5228 16 12C16 6.47715 14.2091 2 12 2M12 22C9.79086 22 8 17.5228 8 12C8 6.47715 9.79086 2 12 2M2 12C2 6.47715 6.47715 2 12 2'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const StorageIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M2 7C2 5.34315 3.34315 4 5 4H19C20.6569 4 22 5.34315 22 7V11H2V7ZM6.5 7.5C6.5 8.05228 6.05228 8.5 5.5 8.5C4.94772 8.5 4.5 8.05228 4.5 7.5C4.5 6.94772 4.94772 6.5 5.5 6.5C6.05228 6.5 6.5 6.94772 6.5 7.5Z'
        fill='currentColor'
      />
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M2 13H22V17C22 18.6569 20.6569 20 19 20H5C3.34315 20 2 18.6569 2 17V13ZM6.5 16.5C6.5 17.0523 6.05228 17.5 5.5 17.5C4.94772 17.5 4.5 17.0523 4.5 16.5C4.5 15.9477 4.94772 15.5 5.5 15.5C6.05228 15.5 6.5 15.9477 6.5 16.5Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        d='M21 12V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V12M21 12H3M21 12V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V12'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='square'
        strokeLinejoin='round'
      />
      <path
        d='M6.5 14.625C6.98325 14.625 7.375 15.0168 7.375 15.5C7.375 15.9832 6.98325 16.375 6.5 16.375C6.01675 16.375 5.625 15.9832 5.625 15.5C5.625 15.0168 6.01675 14.625 6.5 14.625ZM6.5 7.625C6.98325 7.625 7.375 8.01675 7.375 8.5C7.375 8.98325 6.98325 9.375 6.5 9.375C6.01675 9.375 5.625 8.98325 5.625 8.5C5.625 8.01675 6.01675 7.625 6.5 7.625Z'
        fill='currentColor'
        stroke='currentColor'
        strokeWidth='0.75'
      />
    </svg>
  );

export const SearchIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M21 21L17.364 17.364M17.364 17.364C18.9926 15.7353 20 13.4853 20 11C20 6.02944 15.9706 2 11 2C6.02944 2 2 6.02944 2 11C2 15.9706 6.02944 20 11 20C13.4853 20 15.7353 18.9926 17.364 17.364Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
    />
  </svg>
);

export const ConsoleIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'>
    <path
      d='M5 7L9.29289 11.2929C9.68342 11.6834 9.68342 12.3166 9.29289 12.7071L5 17M13 17H19'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const HistoryIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    className='-scale-x-100'
    fill='none'>
    <path
      d='M18 6V18M22 9V15M6.8 21H9.2C10.8802 21 11.7202 21 12.362 20.673C12.9265 20.3854 13.3854 19.9265 13.673 19.362C14 18.7202 14 17.8802 14 16.2V7.8C14 6.11984 14 5.27976 13.673 4.63803C13.3854 4.07354 12.9265 3.6146 12.362 3.32698C11.7202 3 10.8802 3 9.2 3H6.8C5.11984 3 4.27976 3 3.63803 3.32698C3.07354 3.6146 2.6146 4.07354 2.32698 4.63803C2 5.27976 2 6.11984 2 7.8V16.2C2 17.8802 2 18.7202 2.32698 19.362C2.6146 19.9265 3.07354 20.3854 3.63803 20.673C4.27976 21 5.11984 21 6.8 21Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const PlayIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M10.1186 2.63788C8.5271 1.66527 7.73133 1.17897 7.07571 1.23632C6.50412 1.28632 5.98153 1.57941 5.64081 2.04106C5.25 2.57059 5.25 3.50319 5.25 5.36838V18.6314C5.25 20.4966 5.25 21.4292 5.64081 21.9587C5.98153 22.4204 6.50412 22.7135 7.07571 22.7635C7.73133 22.8208 8.5271 22.3345 10.1186 21.3619L20.9702 14.7304C22.4475 13.8276 23.1861 13.3762 23.438 12.7951C23.6578 12.2877 23.6578 11.712 23.438 11.2047C23.1861 10.6236 22.4475 10.1722 20.9702 9.26939L10.1186 2.63788Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        d='M6 17.2942V6.70578C6 4.84059 6 3.90799 6.39081 3.37846C6.73153 2.91681 7.25412 2.62372 7.82571 2.57372C8.48133 2.51637 9.2771 3.00267 10.8686 3.97528L19.5319 9.2695C21.0092 10.1723 21.7478 10.6237 21.9997 11.2048C22.2195 11.7121 22.2195 12.2879 21.9997 12.7952C21.7478 13.3763 21.0092 13.8277 19.5319 14.7305L10.8686 20.0247C9.2771 20.9973 8.48133 21.4836 7.82571 21.4263C7.25412 21.3763 6.73153 21.0832 6.39081 20.6215C6 20.092 6 19.1594 6 17.2942Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const IndexIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M22.2065 1.35514C21.9935 1.24584 21.7123 1.2447 21.15 1.24244C19.5779 1.23612 18 1.25804 16.4538 1.52913C16.0981 1.5915 15.7497 1.66756 15.4043 1.7599C14.7337 1.93922 14.3984 2.02888 13.9246 2.39212C13.5814 2.65529 13.1441 3.22482 12.9785 3.62437C12.75 4.17588 12.75 4.68246 12.75 5.69564V10C12.75 10.4142 12.4142 10.75 12 10.75C11.5858 10.75 11.25 10.4142 11.25 10V5.69564C11.25 4.68246 11.25 4.17587 11.0215 3.62437C10.8559 3.22481 10.4186 2.65529 10.0754 2.39212C9.60165 2.02888 9.26633 1.93922 8.59568 1.7599C8.25035 1.66756 7.90194 1.5915 7.54619 1.52913C5.99998 1.25804 4.42209 1.23612 2.84998 1.24244C2.28769 1.2447 2.00654 1.24584 1.79351 1.35514C1.60562 1.45154 1.4541 1.60367 1.35845 1.79195C1.25001 2.00542 1.25001 2.28695 1.25001 2.85001V11.8071C1.25001 13.3975 1.25001 14.1927 1.53971 14.8032C1.81133 15.3755 2.17113 15.7708 2.71552 16.0948C3.29615 16.4404 4.21311 16.5267 6.04701 16.6993C6.46239 16.7384 6.87606 16.7917 7.28715 16.8637C8.70571 17.1124 10.0018 17.6071 11.5944 18.6309L12 18.8916L12.4056 18.6309C13.9982 17.6071 15.2943 17.1124 16.7129 16.8637C17.124 16.7917 17.5376 16.7384 17.953 16.6993C19.7869 16.5267 20.7039 16.4404 21.2845 16.0948C21.8289 15.7708 22.1887 15.3755 22.4603 14.8032C22.75 14.1927 22.75 13.3975 22.75 11.8071V2.85001C22.75 2.28695 22.75 2.00542 22.6416 1.79195C22.5459 1.60367 22.3944 1.45154 22.2065 1.35514ZM3 18.75C2.58579 18.75 2.25 19.0858 2.25 19.5C2.25 19.9142 2.58579 20.25 3 20.25C4.97377 20.25 6.39687 20.3743 7.67766 20.7236C8.95056 21.0707 10.1262 21.6522 11.584 22.624C11.8359 22.792 12.1641 22.792 12.416 22.624C13.8738 21.6522 15.0494 21.0707 16.3223 20.7236C17.6031 20.3743 19.0262 20.25 21 20.25C21.4142 20.25 21.75 19.9142 21.75 19.5C21.75 19.0858 21.4142 18.75 21 18.75C18.9738 18.75 17.3969 18.8757 15.9277 19.2764C14.585 19.6426 13.3686 20.2283 12 21.1041C10.6314 20.2283 9.41499 19.6426 8.07234 19.2764C6.60313 18.8757 5.02624 18.75 3 18.75Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        d='M12 18C14.4268 16.4399 16.2646 16.0156 18.7998 15.9002C19.9707 15.8469 20.5562 15.8203 20.9643 15.5957C21.3343 15.3921 21.6076 15.106 21.7942 14.7271C22 14.3093 22 13.7586 22 12.6571V2C17.5556 2 15.3333 2 12 4.14286M12 18C9.57324 16.4399 7.7354 16.0156 5.20023 15.9002C4.02927 15.8469 3.44379 15.8203 3.03575 15.5957C2.66572 15.3921 2.39236 15.106 2.20576 14.7271C2 14.3093 2 13.7586 2 12.6571V2C6.44444 2 8.66667 2 12 4.14286M12 18V4.14286M21 19.5C17 19.5 15 20 12 22C9 20 7 19.5 3 19.5'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const AuthIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M11.0248 2.27817C11.6568 2.06092 12.3432 2.06092 12.9752 2.27817L18.9752 4.34067C20.1866 4.7571 21 5.89676 21 7.17773V11.9127C21 14.7195 19.8511 16.7422 18.1875 18.3171C16.6151 19.8058 14.5552 20.9166 12.6319 21.9537L12.4748 22.0384C12.1785 22.1983 11.8215 22.1983 11.5252 22.0384L11.3681 21.9537C9.44484 20.9166 7.38493 19.8058 5.8125 18.3171C4.14891 16.7422 3 14.7195 3 11.9127V7.17774C3 5.89676 3.81336 4.7571 5.02476 4.34067L11.0248 2.27817ZM12 8C10.6193 8 9.5 9.11929 9.5 10.5C9.5 11.5252 10.117 12.4062 11 12.792V15C11 15.5523 11.4477 16 12 16C12.5523 16 13 15.5523 13 15V12.792C13.883 12.4062 14.5 11.5252 14.5 10.5C14.5 9.11929 13.3807 8 12 8Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'>
      <path
        d='M20 7.17737C20 6.32338 19.4578 5.56361 18.6502 5.286L12.6502 3.2235C12.2288 3.07866 11.7712 3.07866 11.3498 3.22349L5.34984 5.286C4.54224 5.56361 4 6.32338 4 7.17737V11.9123C4 16.8848 8 19 12 21.1579C16 19 20 16.8848 20 11.9123V7.17737Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M12 9C11.1716 9 10.5 9.67157 10.5 10.5C10.5 11.3284 11.1716 12 12 12C12.8284 12 13.5 11.3284 13.5 10.5C13.5 9.67157 12.8284 9 12 9ZM12 9V15'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const BranchIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  className,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      xmlns='http://www.w3.org/2000/svg'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      className={className}>
      <path
        d='M6.5 3C4.84315 3 3.5 4.34315 3.5 6C3.5 7.30622 4.33481 8.41746 5.5 8.82929V15.1707C4.33481 15.5825 3.5 16.6938 3.5 18C3.5 19.6569 4.84315 21 6.5 21C8.15685 21 9.5 19.6569 9.5 18C9.5 16.6938 8.66519 15.5825 7.5 15.1707V14C7.5 13.4477 7.94772 13 8.5 13H15.5C17.1569 13 18.5 11.6569 18.5 10V8.82929C19.6652 8.41746 20.5 7.30622 20.5 6C20.5 4.34315 19.1569 3 17.5 3C15.8431 3 14.5 4.34315 14.5 6C14.5 7.30622 15.3348 8.41746 16.5 8.82929V10C16.5 10.5523 16.0523 11 15.5 11H8.5C8.14936 11 7.81278 11.0602 7.5 11.1707V8.82929C8.66519 8.41746 9.5 7.30622 9.5 6C9.5 4.34315 8.15685 3 6.5 3Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <circle
        cx='6.5'
        cy='6'
        r='2'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <circle
        cx='6.5'
        cy='18'
        r='2'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <circle
        cx='17.5'
        cy='6'
        r='2'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M6.5 8V16'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M17.5 8V10C17.5 11.1046 16.6046 12 15.5 12H8.5C7.39543 12 6.5 12.8954 6.5 14V16'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const SnapshotIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  className,
  fill = false,
}) =>
  fill ? (
    <svg
      aria-hidden='true'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      className={className}>
      <path
        d='M14 10C12.8954 10 12 10.8954 12 12C12 13.1046 12.8954 14 14 14C15.1046 14 16 13.1046 16 12C16 10.8954 15.1046 10 14 10Z'
        fill='currentColor'
      />
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M6.32843 3C5.53278 3 4.76972 3.31607 4.20711 3.87868C4.19047 3.89531 4.17443 3.91253 4.15901 3.93029L3.92661 4.19805C2.80035 4.62986 2 5.72041 2 7V17C2 18.6569 3.34315 20 5 20H19C20.6569 20 22 18.6569 22 17V7C22 5.34315 20.6569 4 19 4H10.0858C9.97593 4 9.87057 3.95636 9.79289 3.87868C9.23028 3.31607 8.46722 3 7.67157 3H6.32843ZM10 12C10 9.79086 11.7909 8 14 8C16.2091 8 18 9.79086 18 12C18 14.2091 16.2091 16 14 16C11.7909 16 10 14.2091 10 12ZM7 10C7.55228 10 8 9.55228 8 9C8 8.44772 7.55228 8 7 8C6.44772 8 6 8.44772 6 9C6 9.55228 6.44772 10 7 10Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        d='M21 17V7C21 5.89543 20.1046 5 19 5H10.0858C9.71071 5 9.351 4.851 9.08579 4.58579C8.71071 4.21071 8.20201 4 7.67157 4H6.32843C5.79799 4 5.28929 4.21071 4.91421 4.58579L4.5 5.06301C3.63739 5.28503 3 6.06808 3 7V17C3 18.1046 3.89543 19 5 19H19C20.1046 19 21 18.1046 21 17Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinejoin='round'
      />
      <path
        d='M17 12C17 13.6569 15.6569 15 14 15C12.3431 15 11 13.6569 11 12C11 10.3431 12.3431 9 14 9C15.6569 9 17 10.3431 17 12Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinejoin='round'
      />
      <path
        d='M7 9H7.01'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
      />
    </svg>
  );

export const UserIcon: FunctionComponent<IconProps & { fill?: boolean }> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'>
      <path
        d='M6.5 7.5C6.5 4.46243 8.96243 2 12 2C15.0376 2 17.5 4.46243 17.5 7.5C17.5 10.5376 15.0376 13 12 13C8.96243 13 6.5 10.5376 6.5 7.5Z'
        fill='currentColor'
      />
      <path
        d='M4 21C3.44772 21 3 20.5523 3 20V19C3 16.2386 5.23858 14 8 14H16C18.7614 14 21 16.2386 21 19V20C21 20.5523 20.5523 21 20 21H4Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      aria-hidden='true'
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'>
      <path
        d='M4 20V19C4 16.7909 5.79086 15 8 15H16C18.2091 15 20 16.7909 20 19V20'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
      />
      <path
        d='M16.5 7.5C16.5 9.98528 14.4853 12 12 12C9.51472 12 7.5 9.98528 7.5 7.5C7.5 5.01472 9.51472 3 12 3C14.4853 3 16.5 5.01472 16.5 7.5Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
      />
    </svg>
  );

export const SettingsIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'>
    <path
      d='M7.98941 5.39755L7.30515 5.23965C6.72652 5.10612 6.11991 5.28009 5.7 5.7C5.28009 6.11991 5.10612 6.72651 5.23965 7.30515L5.39755 7.9894C5.57956 8.7781 5.25434 9.59711 4.58086 10.0461L3.74885 10.6008C3.28101 10.9127 3 11.4377 3 12C3 12.5623 3.28101 13.0873 3.74885 13.3992L4.58086 13.9539C5.25434 14.4029 5.57956 15.2219 5.39756 16.0106L5.23965 16.6949C5.10612 17.2735 5.28009 17.8801 5.7 18.3C6.11991 18.7199 6.72651 18.8939 7.30515 18.7604L7.9894 18.6024C8.7781 18.4204 9.59711 18.7457 10.0461 19.4191L10.6008 20.2512C10.9127 20.719 11.4377 21 12 21C12.5623 21 13.0873 20.719 13.3992 20.2512L13.9539 19.4191C14.4029 18.7457 15.2219 18.4204 16.0106 18.6024L16.6949 18.7604C17.2735 18.8939 17.8801 18.7199 18.3 18.3C18.7199 17.8801 18.8939 17.2735 18.7604 16.6949L18.6024 16.0106C18.4204 15.2219 18.7457 14.4029 19.4191 13.9539L20.2512 13.3992C20.719 13.0873 21 12.5623 21 12C21 11.4377 20.719 10.9127 20.2512 10.6008L19.4191 10.0461C18.7457 9.59711 18.4204 8.7781 18.6024 7.98941L18.7604 7.30515C18.8939 6.72652 18.7199 6.11991 18.3 5.7C17.8801 5.28009 17.2735 5.10612 16.6949 5.23965L16.0106 5.39755C15.2219 5.57956 14.4029 5.25434 13.9539 4.58086L13.3992 3.74884C13.0873 3.28101 12.5623 3 12 3C11.4377 3 10.9127 3.28101 10.6008 3.74885L10.0461 4.58086C9.59711 5.25434 8.7781 5.57956 7.98941 5.39755Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinejoin='round'
    />
    <path
      d='M15 12C15 13.6569 13.6569 15 12 15C10.3431 15 9 13.6569 9 12C9 10.3431 10.3431 9 12 9C13.6569 9 15 10.3431 15 12Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinejoin='round'
    />
  </svg>
);

export const SignOutIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    aria-hidden='true'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'>
    <path
      d='M11.25 20H6C4.89543 20 4 19.1046 4 18L4 6C4 4.89543 4.89543 4 6 4L11.25 4'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M15.5 16.5L20 12C18.2426 10.2426 17.2574 9.25735 15.5 7.5'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M19.5 12L9 12'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const HiveIcon: FunctionComponent<IconProps> = ({ size = 16, className }) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M8.1426 2.76465C7.85845 2.29107 8.01202 1.67681 8.4856 1.39266C8.95918 1.10851 9.57344 1.26208 9.85759 1.73566L11.3576 4.23566C11.4155 4.33221 11.4553 4.4346 11.4778 4.53886C11.6482 4.51336 11.8226 4.50015 12.0001 4.50015C12.1776 4.50015 12.352 4.51336 12.5224 4.53886C12.5449 4.4346 12.5847 4.33221 12.6426 4.23566L14.1426 1.73566C14.4267 1.26208 15.041 1.10851 15.5146 1.39266C15.9882 1.67681 16.1417 2.29107 15.8576 2.76465L14.3576 5.26465C14.3382 5.29704 14.3172 5.32794 14.2948 5.3573C15.0332 5.999 15.5001 6.94505 15.5001 8.00015C15.5001 8.00012 15.5001 8.00018 15.5001 8.00015C15.5001 8.97473 15.1017 9.85634 14.459 10.4909C13.9228 11.0202 13.2167 11.3777 12.4298 11.474C12.4298 11.474 12.4298 11.4741 12.4298 11.474C12.2889 11.4913 12.1455 11.5002 12 11.5002C11.8545 11.5002 11.7111 11.4913 11.5702 11.4741C11.5702 11.4741 11.5702 11.4741 11.5702 11.4741C10.7834 11.3777 10.0773 11.0202 9.54125 10.4909C9.54124 10.4909 9.54125 10.491 9.54125 10.4909C9.39039 10.342 9.25302 10.1797 9.13107 10.0055C9.13103 10.0055 9.13112 10.0055 9.13107 10.0055C8.73335 9.4376 8.50009 8.74613 8.50009 8.00015C8.50009 6.94505 8.96696 5.99899 9.70539 5.35729C9.68302 5.32793 9.66204 5.29704 9.6426 5.26465L8.1426 2.76465Z'
      fill='currentColor'
    />
    <path
      d='M6.99968 10.294C3.9338 11.0977 2.47471 13.5083 2.1 17.0032C1.98225 18.1015 2.90483 19.0293 3.99168 18.8322C7.41879 18.2107 9.09413 15.9201 9.4835 12.892C8.39243 12.3296 7.51379 11.4129 6.99968 10.294Z'
      fill='currentColor'
    />
    <path
      d='M11.38 13.4657C11.1326 14.8551 10.6334 16.1679 9.8023 17.3053C9.30503 17.9857 8.71494 18.5686 8.03835 19.051C8.25207 19.4391 8.49613 19.7972 8.768 20.1176C9.36688 20.8235 10.1262 21.3714 11 21.6139V22.0002C11 22.5525 11.4477 23.0002 12 23.0002C12.5523 23.0002 13 22.5525 13 22.0002V21.6139C13.8738 21.3714 14.6331 20.8235 15.2319 20.1176C15.5038 19.7971 15.7479 19.4391 15.9616 19.0509C15.285 18.5685 14.695 17.9857 14.1977 17.3053C13.3666 16.1679 12.8675 14.8551 12.62 13.4657C12.4165 13.4885 12.2096 13.5002 12 13.5002C11.7904 13.5002 11.5835 13.4885 11.38 13.4657Z'
      fill='currentColor'
    />
    <path
      d='M14.5167 12.892C14.906 15.9201 16.5814 18.2107 20.0085 18.8322C21.0954 19.0293 22.0167 18.1021 21.9155 17.0021C21.5803 13.3597 20.2059 11.0149 17.0146 10.2628C16.5025 11.3958 15.6178 12.3243 14.5167 12.892Z'
      fill='currentColor'
    />
  </svg>
);

export const MoreIcon: FunctionComponent<IconProps> = ({
  size = 16,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'>
    <path
      d='M12 5C12.5523 5 13 4.55228 13 4C13 3.44772 12.5523 3 12 3C11.4477 3 11 3.44772 11 4C11 4.55228 11.4477 5 12 5Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M12 13C12.5523 13 13 12.5523 13 12C13 11.4477 12.5523 11 12 11C11.4477 11 11 11.4477 11 12C11 12.5523 11.4477 13 12 13Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M12 21C12.5523 21 13 20.5523 13 20C13 19.4477 12.5523 19 12 19C11.4477 19 11 19.4477 11 20C11 20.5523 11.4477 21 12 21Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const NamespaceIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  className,
  fill = false,
}) =>
  fill ? (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        d='M5 3C3.34315 3 2 4.34315 2 6V17C2 18.6569 3.34315 20 5 20H19C20.6569 20 22 18.6569 22 17V9C22 7.34315 20.6569 6 19 6L12.5352 6L11.4258 4.3359C10.8694 3.5013 9.93269 3 8.92963 3H5Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        d='M3 6V17C3 18.1046 3.89543 19 5 19H19C20.1046 19 21 18.1046 21 17V9C21 7.89543 20.1046 7 19 7H12.5352C12.2008 7 11.8886 6.8329 11.7031 6.5547L10.5937 4.8906C10.2228 4.3342 9.59834 4 8.92963 4H5C3.89543 4 3 4.89543 3 6Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const NamespaceIconOpen: FunctionComponent<FilledIconProps> = ({
  size = 16,
  strokeWidth = 2,
  fill = false,
  className,
}) =>
  fill ? (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        fillRule='evenodd'
        clipRule='evenodd'
        d='M3 6C3 4.34315 4.34315 3 6 3H14C15.3062 3 16.4175 3.83481 16.8293 5H18C19.6569 5 21 6.34315 21 8V10.267C21.6 10.6132 22.0039 11.2614 22.0039 12.0039V18C22.0039 19.6569 20.6608 21 19.0039 21H5.00391C3.34705 21 2.00391 19.6569 2.00391 18V8.99609C2.00391 8.25806 2.40444 7.61358 3 7.26817V6ZM5 7H8.17548C8.97113 7 9.73419 7.31607 10.2968 7.87868L12.1252 9.70711C12.3128 9.89464 12.5671 10 12.8323 10H15V6C15 5.44772 14.5523 5 14 5H6C5.44772 5 5 5.44772 5 6V7ZM17 7V10H19V8C19 7.44772 18.5523 7 18 7H17Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        d='M4 8V6C4 4.89543 4.89543 4 6 4H14C15.1046 4 16 4.89543 16 6V6M4 8V8C3.44987 8 3.00391 8.44597 3.00391 8.99609V18C3.00391 19.1046 3.89934 20 5.00391 20H19.0039C20.1085 20 21.0039 19.1046 21.0039 18V12.0039C21.0039 11.4495 20.5544 11 20 11V11M4 8H8.17548C8.70591 8 9.21462 8.21071 9.58969 8.58579L11.4181 10.4142C11.7932 10.7893 12.3019 11 12.8323 11H16M16 11V6M16 11H20M16 6H18C19.1046 6 20 6.89543 20 8V11'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinejoin='round'
      />
    </svg>
  );

export const ChevronRightIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M10 16L13.2929 12.7071C13.6834 12.3166 13.6834 11.6834 13.2929 11.2929L10 8'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const CrossIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M5 5L19 19M19 5L5 19'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
    />
  </svg>
);

export const ChevronUpDownIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M8 9.00009L11.2929 5.7072C11.6834 5.31668 12.3166 5.31668 12.7071 5.7072L16 9.00009'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M8 15L11.2929 18.2929C11.6834 18.6834 12.3166 18.6834 12.7071 18.2929L16 15'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const LinkIcon: FunctionComponent<IconProps> = ({ size = 16, className }) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      fillRule='evenodd'
      clipRule='evenodd'
      d='M14 5C13.4477 5 13 4.55228 13 4C13 3.44772 13.4477 3 14 3H20C20.5523 3 21 3.44772 21 4V10C21 10.5523 20.5523 11 20 11C19.4477 11 19 10.5523 19 10V6.41421L11.7071 13.7071C11.3166 14.0976 10.6834 14.0976 10.2929 13.7071C9.90237 13.3166 9.90237 12.6834 10.2929 12.2929L17.5858 5H14ZM7.16146 5L9 5C9.55229 5 10 5.44772 10 6C10 6.55228 9.55229 7 9 7H7.2C6.62345 7 6.25117 7.00078 5.96784 7.02393C5.69617 7.04612 5.59546 7.0838 5.54601 7.10899C5.35785 7.20487 5.20487 7.35785 5.109 7.54601C5.0838 7.59545 5.04612 7.69617 5.02393 7.96784C5.00078 8.25117 5 8.62345 5 9.2V16.8C5 17.3766 5.00078 17.7488 5.02393 18.0322C5.04612 18.3038 5.0838 18.4045 5.109 18.454C5.20487 18.6422 5.35785 18.7951 5.54601 18.891C5.59546 18.9162 5.69617 18.9539 5.96784 18.9761C6.25117 18.9992 6.62345 19 7.2 19H14.8C15.3766 19 15.7488 18.9992 16.0322 18.9761C16.3038 18.9539 16.4045 18.9162 16.454 18.891C16.6422 18.7951 16.7951 18.6422 16.891 18.454C16.9162 18.4045 16.9539 18.3038 16.9761 18.0322C16.9992 17.7488 17 17.3766 17 16.8V15C17 14.4477 17.4477 14 18 14C18.5523 14 19 14.4477 19 15V16.8385C19 17.3657 19 17.8205 18.9694 18.195C18.9371 18.5904 18.8658 18.9836 18.673 19.362C18.3854 19.9265 17.9265 20.3854 17.362 20.673C16.9836 20.8658 16.5904 20.9371 16.195 20.9694C15.8205 21 15.3657 21 14.8386 21H7.16144C6.6343 21 6.17954 21 5.80497 20.9694C5.40963 20.9371 5.01641 20.8658 4.63803 20.673C4.07354 20.3854 3.6146 19.9265 3.32698 19.362C3.13419 18.9836 3.06287 18.5904 3.03057 18.195C2.99997 17.8205 2.99998 17.3657 3 16.8385V9.16146C2.99998 8.63431 2.99997 8.17954 3.03057 7.80497C3.06287 7.40963 3.13419 7.01641 3.32698 6.63803C3.6146 6.07354 4.07354 5.6146 4.63803 5.32698C5.01641 5.13419 5.40963 5.06287 5.80497 5.03057C6.17955 4.99997 6.63431 4.99998 7.16146 5Z'
      fill='currentColor'
    />
  </svg>
);

export const TrashIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M5 6.5L5.87156 19.1376C5.94388 20.1863 6.81565 21 7.86682 21H16.1332C17.1843 21 18.0561 20.1863 18.1284 19.1376L19 6.5'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M10 11V16'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M14 11V16'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M3.5 6H20.5'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M8.07092 5.74621C8.42348 3.89745 10.0485 2.5 12 2.5C13.9515 2.5 15.5765 3.89745 15.9291 5.74621'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const CopyIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M7 9V16C7 18.7614 9.23858 21 12 21C14.7614 21 17 18.7614 17 16V5.5C17 4.11929 15.8807 3 14.5 3C13.1193 3 12 4.11929 12 5.5V15'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const ResourceIcon: FunctionComponent<
  FilledIconProps & { type: 'namespace' | 'database' | 'branch' | 'snapshot' }
> = ({ size = 16, className, strokeWidth = 2, type, fill = false }) => {
  switch (type) {
    case 'namespace':
      return (
        <NamespaceIcon
          size={size}
          className={className}
          strokeWidth={strokeWidth}
          fill={fill}
        />
      );

    case 'database':
      return (
        <DatabaseIcon
          size={size}
          className={className}
          strokeWidth={strokeWidth}
          fill={fill}
        />
      );

    case 'branch':
      return (
        <BranchIcon
          size={size}
          className={className}
          strokeWidth={strokeWidth}
          fill={fill}
        />
      );

    case 'snapshot':
      return (
        <SnapshotIcon
          size={size}
          className={className}
          strokeWidth={strokeWidth}
          fill={fill}
        />
      );
  }
};

export const WarningIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M3.27481 15.998L10.2765 3.99036C11.0464 2.66988 12.9536 2.66988 13.7235 3.99035L20.7252 15.998C21.5011 17.3288 20.5416 19 19.0016 19H4.99836C3.45836 19 2.49885 17.3288 3.27481 15.998Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='square'
    />
    <path
      d='M12 9.01953V12.0138'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
    />
    <path
      d='M12 15.25C12.1381 15.25 12.25 15.1381 12.25 15C12.25 14.8619 12.1381 14.75 12 14.75C11.8619 14.75 11.75 14.8619 11.75 15C11.75 15.1381 11.8619 15.25 12 15.25Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='square'
    />
    <path
      d='M12 15H12.01'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
    />
  </svg>
);

export const MetricsIcon: FunctionComponent<FilledIconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
  fill = false,
}) =>
  fill ? (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        d='M12 2C11.4477 2 11 2.44772 11 3V5C11 5.55228 11.4477 6 12 6C12.5523 6 13 5.55228 13 5V4.06189C16.9463 4.55399 20 7.92038 20 12C20 16.4183 16.4183 20 12 20C7.58172 20 4 16.4183 4 12C4 11.0632 4.16061 10.166 4.45496 9.33325C4.639 8.81253 4.36608 8.24121 3.84536 8.05716C3.32465 7.87311 2.75332 8.14604 2.56928 8.66675C2.20032 9.71063 2 10.833 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2Z'
        fill='currentColor'
      />
      <path
        d='M5.04289 5.04289C5.43342 4.65237 6.06658 4.65237 6.45711 5.04289L10.3349 8.92069C10.8301 8.65237 11.3972 8.5 12 8.5C13.933 8.5 15.5 10.067 15.5 12C15.5 13.933 13.933 15.5 12 15.5C10.067 15.5 8.5 13.933 8.5 12C8.5 11.3972 8.65237 10.8301 8.92069 10.3349L5.04289 6.45711C4.65237 6.06658 4.65237 5.43342 5.04289 5.04289Z'
        fill='currentColor'
      />
    </svg>
  ) : (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}>
      <path
        d='M10 10L5.75 5.75M12 5V3C16.9706 3 21 7.02944 21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 10.9481 3.18046 9.93834 3.51212 9M14.5 12C14.5 13.3807 13.3807 14.5 12 14.5C10.6193 14.5 9.5 13.3807 9.5 12C9.5 10.6193 10.6193 9.5 12 9.5C13.3807 9.5 14.5 10.6193 14.5 12Z'
        stroke='currentColor'
        strokeWidth={strokeWidth}
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );

export const NotFoundIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M12.0218 11.6633C12.1234 10.9868 12.5019 10.6214 12.8813 10.3636C13.2524 10.1113 13.6234 9.78387 13.6234 9.17768C13.6234 8.34097 12.9522 7.66333 12.1234 7.66333C11.2946 7.66333 10.6234 8.34097 10.6234 9.17768M11.9977 20.5358L14.7377 18.2657C14.9171 18.1171 15.1427 18.0358 15.3757 18.0358L18.002 18.0358C19.1065 18.0357 20.002 17.1403 20.002 16.0358V6C20.002 4.89543 19.1065 4 18.0019 4L6.00195 4.00002C4.89738 4.00002 4.00195 4.89545 4.00195 6.00002V16.0358C4.00195 17.1403 4.89738 18.0358 6.00195 18.0358H8.65157C8.8865 18.0358 9.11393 18.1185 9.29398 18.2694L11.9977 20.5358Z'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
    />
    <path
      d='M12 13.625C12.4832 13.625 12.875 14.0168 12.875 14.5C12.875 14.9832 12.4832 15.375 12 15.375C11.5168 15.375 11.125 14.9832 11.125 14.5C11.125 14.0168 11.5168 13.625 12 13.625Z'
      fill='currentColor'
      stroke='currentColor'
      strokeWidth={strokeWidth}
    />
  </svg>
);

export const ImportIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M19 18.584C20.7659 17.8124 22 16.0503 22 14C22 11.2386 19.7614 9 17 9C16.4547 9 15.9299 9.08728 15.4386 9.24864C14.3696 6.75042 11.8892 5 9 5C5.13401 5 2 8.13401 2 12C2 14.3787 3.18652 16.4804 5 17.7453M14.5 16.5L12 14L9.5 16.5M12 20V14.75'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const RestoreIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <path
      d='M3 5V9H7'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M3.51172 15C4.74723 18.4956 8.08094 21 11.9996 21C16.9702 21 20.9996 16.9706 20.9996 12C20.9996 7.02944 16.9702 3 11.9996 3C8.27045 3 5.07102 5.26806 3.70551 8.5'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M12 8V12L15 15'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);

export const MergeIcon: FunctionComponent<IconProps> = ({
  size = 16,
  className,
  strokeWidth = 2,
}) => (
  <svg
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    xmlns='http://www.w3.org/2000/svg'
    aria-hidden='true'
    className={className}>
    <circle
      cx='6'
      cy='6'
      r='2'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <circle
      cx='6'
      cy='18'
      r='2'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <circle
      cx='18'
      cy='18'
      r='2'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M6 8V16'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M13 6H16C17.1046 6 18 6.89543 18 8V16'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M14 4L12 6L14 8'
      stroke='currentColor'
      strokeWidth={strokeWidth}
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
);
