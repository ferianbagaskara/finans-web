import React from 'react';
import { useFinansStore } from '../store/useFinansStore';

interface PrivacyValueProps {
  children: React.ReactNode;
  className?: string;
}

export const PrivacyValue: React.FC<PrivacyValueProps> = ({
  children,
  className = '',
}) => {
  const privacyBlur = useFinansStore((s) => s.privacyBlur);

  if (privacyBlur) {
    return (
      <span
        data-numeric="true"
        className={`tabular-nums inline-block blur-[6px] select-none transition-[filter] duration-150 ${className}`}
        aria-label="Hidden value"
      >
        <span aria-hidden="true">{children}</span>
      </span>
    );
  }

  return (
    <span
      data-numeric="true"
      className={`tabular-nums transition-[filter] duration-150 ${className}`}
    >
      {children}
    </span>
  );
};
