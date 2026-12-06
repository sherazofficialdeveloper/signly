import React from 'react';
import { X } from 'lucide-react';

interface CloseButtonProps {
  onClick: () => void;
  variant?: 'pill' | 'header' | 'inline';
  label?: string;
  style?: React.CSSProperties;
}

export const CloseButton: React.FC<CloseButtonProps> = ({
  onClick,
  variant = 'pill',
  label = 'Close',
  style,
}) => {
  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '6px 4px',
          border: 'none',
          backgroundColor: 'transparent',
          color: 'var(--ink)',
          fontSize: '14px',
          fontWeight: 600,
          cursor: 'pointer',
          ...style,
        }}
      >
        <X size={16} />
        <span>{label}</span>
      </button>
    );
  }

  if (variant === 'header') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          borderRadius: '999px',
          border: '1px solid var(--line)',
          backgroundColor: 'var(--card-subtle)',
          color: 'var(--ink)',
          fontSize: '13px',
          fontWeight: 600,
          cursor: 'pointer',
          ...style,
        }}
      >
        <X size={15} />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '8px 16px',
        borderRadius: '999px',
        border: 'none',
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
        color: '#141413',
        fontSize: '14px',
        fontWeight: 600,
        cursor: 'pointer',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.25)',
        ...style,
      }}
    >
      <X size={16} />
      <span>{label}</span>
    </button>
  );
};

