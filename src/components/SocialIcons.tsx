import React from 'react';

interface IconProps {
  className?: string;
}

export const XiaohongshuIcon: React.FC<IconProps> = ({ className = 'social-svg' }) => (
  <svg
    className={className}
    width="15"
    height="15"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
  >
    <rect
      x="1.5"
      y="2"
      width="13"
      height="12"
      rx="2"
      stroke="currentColor"
      strokeWidth="1.35"
    />
    <path
      d="M5 5.2v5.6M8 4.8v6.4M11 6.2v4.6M4 8.2h2M10 8h2.2"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="square"
    />
  </svg>
);

export const XIcon: React.FC<IconProps> = ({ className = 'social-svg' }) => (
  <svg
    className={className}
    width="15"
    height="15"
    viewBox="0 0 16 16"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M9.47 6.86 14.3 1.25h-1.14l-4.2 4.87L5.61 1.25H1.75l5.06 7.37-5.06 5.88h1.14l4.43-5.15 3.54 5.15h3.86L9.47 6.86Zm-1.57 1.82-.51-.73-4.08-5.84h1.76l3.29 4.71.51.73 4.28 6.13h-1.76L7.9 8.68Z" />
  </svg>
);

export const GitHubIcon: React.FC<IconProps> = ({ className = 'social-svg' }) => (
  <svg
    className={className}
    width="15"
    height="15"
    viewBox="0 0 16 16"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M8 1C4.13 1 1 4.13 1 8c0 3.1 2.01 5.72 4.79 6.65.35.06.48-.15.48-.34 0-.17-.01-.72-.01-1.3-1.95.42-2.36-.83-2.36-.83-.32-.81-.78-1.02-.78-1.02-.64-.44.05-.43.05-.43.7.05 1.07.72 1.07.72.63 1.07 1.64.76 2.04.58.06-.45.24-.76.44-.94-1.55-.18-3.19-.78-3.19-3.46 0-.76.27-1.39.72-1.88-.07-.18-.31-.89.07-1.85 0 0 .59-.19 1.93.72a6.7 6.7 0 0 1 3.5 0c1.34-.91 1.93-.72 1.93-.72.38.96.14 1.67.07 1.85.45.49.72 1.12.72 1.88 0 2.69-1.64 3.28-3.2 3.45.25.22.48.64.48 1.3 0 .94-.01 1.7-.01 1.93 0 .19.13.41.48.34A7 7 0 0 0 15 8c0-3.87-3.13-7-7-7Z"
    />
  </svg>
);
