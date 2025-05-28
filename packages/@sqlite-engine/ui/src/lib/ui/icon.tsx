import type { FC } from 'hono/jsx';

interface IconProps {
  size?: number;
  strokeWidth?: number;
}

export const FilterIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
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
      stroke-width={strokeWidth}
      stroke-linecap='round'
    />
  </svg>
);

export const PlusIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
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
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const OverviewIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M7 8H17M7 12H13M7 16H15M11.6 22H12.4C15.7603 22 17.4405 22 18.7239 21.346C19.8529 20.7708 20.7708 19.8529 21.346 18.7239C22 17.4405 22 15.7603 22 12.4V11.6C22 8.23969 22 6.55953 21.346 5.27606C20.7708 4.14708 19.8529 3.2292 18.7239 2.65396C17.4405 2 15.7603 2 12.4 2H11.6C8.23969 2 6.55953 2 5.27606 2.65396C4.14708 3.2292 3.2292 4.14708 2.65396 5.27606C2 6.55953 2 8.23969 2 11.6V12.4C2 15.7603 2 17.4405 2.65396 18.7239C3.2292 19.8529 4.14708 20.7708 5.27606 21.346C6.55953 22 8.23969 22 11.6 22Z'
      stroke='currentColor'
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const SchemaIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M12 9L12 22M2 9H22M2 15H22M10 22H14C16.8003 22 18.2004 22 19.27 21.455C20.2108 20.9757 20.9757 20.2108 21.455 19.27C22 18.2004 22 16.8003 22 14V10C22 7.19974 22 5.79961 21.455 4.73005C20.9757 3.78924 20.2108 3.02433 19.27 2.54497C18.2004 2 16.8003 2 14 2H10C7.19974 2 5.79961 2 4.73005 2.54497C3.78924 3.02433 3.02433 3.78924 2.54497 4.73005C2 5.79961 2 7.19974 2 10V14C2 16.8003 2 18.2004 2.54497 19.27C3.02433 20.2108 3.78924 20.9757 4.73005 21.455C5.79961 22 7.19974 22 10 22Z'
      stroke='currentColor'
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const DatabaseIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M21 12C21 13.6569 16.9706 15 12 15C7.02944 15 3 13.6569 3 12M21 5C21 6.65685 16.9706 8 12 8C7.02944 8 3 6.65685 3 5M21 5C21 3.34315 16.9706 2 12 2C7.02944 2 3 3.34315 3 5M21 5V19C21 20.6569 16.9706 22 12 22C7.02944 22 3 20.6569 3 19V5'
      stroke='currentColor'
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const ReplaceIcon: FC<IconProps> = ({ size = 16, strokeWidth = 3 }) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    class='p-0.5'
    fill='none'>
    <path
      d='M2 20H4.25227C5.59228 20 6.26228 20 6.81969 19.7658C7.31151 19.5592 7.73933 19.2251 8.05907 18.7981C8.42146 18.3142 8.58396 17.6642 8.90896 16.3642L11.091 7.63583C11.416 6.33583 11.5785 5.68584 11.9409 5.20187C12.2607 4.77485 12.6885 4.44082 13.1803 4.23419C13.7377 4 14.4077 4 15.7477 4H22M22 4L19 1M22 4L19 7M2 4H8M22 20L19 23M22 20L19 17M22 20H12'
      stroke='currentColor'
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const DownloadIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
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
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const JsonIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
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
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const EditIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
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
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const LinkIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'
    class='-translate-x-1 opacity-0 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-hover:duration-0'>
    <path
      d='M10 6L16 12L10 18'
      stroke='currentColor'
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const HomeIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M22 17V11.845C22 10.433 22 9.72701 21.8204 9.07517C21.6613 8.49771 21.3998 7.95353 21.0483 7.46857C20.6514 6.92115 20.1001 6.48011 18.9976 5.59805L16.9976 3.99805C15.214 2.57118 14.3222 1.85774 13.3332 1.58413C12.4608 1.34279 11.5392 1.34279 10.6668 1.58413C9.67783 1.85774 8.78603 2.57118 7.00244 3.99805L5.00244 5.59805C3.89986 6.48011 3.34857 6.92115 2.95174 7.46857C2.6002 7.95353 2.33865 8.49771 2.17957 9.07517C2 9.72701 2 10.433 2 11.845V17C2 19.7614 4.23858 22 7 22C8.10457 22 9 21.1046 9 20V15.9999C9 14.3431 10.3431 12.9999 12 12.9999C13.6569 12.9999 15 14.3431 15 15.9999V20C15 21.1046 15.8954 22 17 22C19.7614 22 22 19.7614 22 17Z'
      stroke='currentColor'
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const ServerIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M6 8L2 12L6 16M18 8L22 12L18 16M14 3L10 21'
      stroke='currentColor'
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const StorageIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
  <svg
    aria-hidden='true'
    xmlns='http://www.w3.org/2000/svg'
    width={size}
    height={size}
    viewBox='0 0 24 24'
    fill='none'>
    <path
      d='M8.99978 9V11M14.9998 7V11M11.9998 7V11M5.85401 5.77492L6.75355 4.69547C7.48534 3.81732 7.85124 3.37825 8.28474 3.04333C8.86681 2.59362 9.54094 2.27788 10.259 2.11861C10.7939 2 11.3654 2 12.5085 2V2C14.83 2 15.9908 2 16.9069 2.37798C18.1371 2.88559 19.1142 3.86269 19.6218 5.09292C19.9998 6.009 19.9998 7.16976 19.9998 9.49127V14C19.9998 16.8003 19.9998 18.2004 19.4548 19.27C18.9754 20.2108 18.2105 20.9757 17.2697 21.455C16.2002 22 14.8 22 11.9998 22V22C9.19952 22 7.79938 22 6.72983 21.455C5.78902 20.9757 5.02411 20.2108 4.54475 19.27C3.99978 18.2004 3.99978 16.8003 3.99978 14V10.8964C3.99978 9.82367 3.99978 9.2873 4.10798 8.77567C4.20397 8.3218 4.36266 7.88351 4.57948 7.47339C4.82389 7.01107 5.16726 6.59902 5.85401 5.77492Z'
      stroke='currentColor'
      stroke-width={strokeWidth}
      stroke-linecap='round'
      stroke-linejoin='round'
    />
  </svg>
);

export const SearchIcon: FC<IconProps> = ({ size = 16, strokeWidth = 2 }) => (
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
      stroke-width={strokeWidth}
      stroke-linecap='round'
    />
  </svg>
);
