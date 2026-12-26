import React from 'react';

interface LogoMarkProps {
  size?: number;
  monochrome?: boolean;
  className?: string;
}

export const LogoMark: React.FC<LogoMarkProps> = ({
  size = 24,
  monochrome = false,
  className = '',
}) => {
  const spine = monochrome ? 'currentColor' : 'var(--logo-spine, #1F2937)';
  const full = monochrome ? 'currentColor' : '#38BDF8';
  const semi = monochrome ? 'currentColor' : '#34D399';
  const non = monochrome ? 'currentColor' : '#FDE047';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path d="M 16 14 H 25 V 49.5 A 4.5 4.5 0 0 1 20.5 54 H 16 Z" fill={spine} />
      <path d="M 20.5 10 H 54 V 14.5 A 4.5 4.5 0 0 1 49.5 19 H 16 V 14.5 A 4.5 4.5 0 0 1 20.5 10 Z" fill={full} />
      <path d="M 15.5 23 H 47 V 27.5 A 4.5 4.5 0 0 1 42.5 32 H 11 V 27.5 A 4.5 4.5 0 0 1 15.5 23 Z" fill={semi} />
      <path d="M 15.5 36 H 39 V 40.5 A 4.5 4.5 0 0 1 34.5 45 H 11 V 40.5 A 4.5 4.5 0 0 1 15.5 36 Z" fill={non} />
    </svg>
  );
};

interface FinerraLogoProps {
  markSize?: number;
  className?: string;
  hideWordmarkOnTiny?: boolean;
}

export const FinerraLogo: React.FC<FinerraLogoProps> = ({
  markSize = 24,
  className = '',
  hideWordmarkOnTiny = false,
}) => (
  <span className={`inline-flex items-center gap-2 select-none ${hideWordmarkOnTiny ? 'max-[380px]:gap-1.5' : ''} ${className}`}>
    <LogoMark size={markSize} className="shrink-0" />
    <span className={`text-[16px] font-bold tracking-[-0.015em] text-ink-primary ${hideWordmarkOnTiny ? 'max-[380px]:hidden' : ''}`}>
      Finerra
    </span>
  </span>
);
