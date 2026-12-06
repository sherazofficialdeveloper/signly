import React, { useRef } from 'react';
import { ChevronDown } from 'lucide-react';

interface DateSelectProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

export const DateSelect: React.FC<DateSelectProps> = ({
  value,
  onChange,
  placeholder = 'Select date',
  ariaLabel,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    try {
      if (typeof (el as any).showPicker === 'function') {
        (el as any).showPicker();
        return;
      }
    } catch {}
    el.focus();
    el.click();
  };

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        onClick={openPicker}
        aria-label={ariaLabel || placeholder}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          textAlign: 'left',
          fontFamily: 'inherit',
          fontSize: '14px',
          lineHeight: 1.5,
          color: value ? 'var(--ink)' : 'var(--mute)',
          backgroundColor: 'var(--card)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--radius-sm)',
          padding: '9px 12px',
          cursor: 'pointer'
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {value || placeholder}
        </span>
        <ChevronDown size={15} style={{ color: 'var(--mute)', flexShrink: 0 }} />
      </button>
      <input
        ref={inputRef}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0,
          pointerEvents: 'none',
          width: '100%',
          height: '100%',
          padding: 0,
          border: 'none'
        }}
      />
    </div>
  );
};
