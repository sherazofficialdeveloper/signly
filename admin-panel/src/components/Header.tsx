import React from 'react';
import { LogOut, Moon, Sun } from 'lucide-react';
import { User } from '../types';

interface HeaderProps {
  currentUser: User | null;
  onLogout: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  onLogout,
  isDark,
  onToggleTheme
}) => {
  return (
    <header
      style={{
        backgroundColor: 'var(--bg)',
        position: 'sticky',
        top: 0,
        zIndex: 50
      }}
    >
      <div
        style={{
          maxWidth: '1180px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '10px 14px',
          borderBottom: '1px solid var(--line)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
          <svg width="36" height="36" viewBox="0 0 1254 1254" aria-label="i-Sign" style={{ borderRadius: '8px', flexShrink: 0 }}>
            <rect width="1254" height="1254" rx="236" fill="#D97757" />
            <g fill="#F5F4ED">
              <ellipse cx="626" cy="506.5" rx="346" ry="337.5" />
              <path d="M577 820H676V1035C676 1062 654 1084 626.5 1084S577 1062 577 1035Z" />
            </g>
            <path fill="#C15F3C" d="M630 284C735 284 802 332 816 365C819 372 820 378 820 385C820 409 800 428 775 428C759 428 746 421 737 410C716 383 680 365 630 365C572 365 529 388 529 420C529 447 555 457 600 464L694 480C783 496 834 529 834 598C834 677 747 739 632 739C537 739 466 700 438 650C432 640 429 632 429 623C429 599 449 579 473 579C492 579 508 589 516 605C533 638 576 660 632 660C692 660 736 635 736 605C736 580 713 570 668 563L575 547C486 531 432 494 432 426C432 346 516 284 630 284Z" />
          </svg>

          <div style={{ minWidth: 0 }}>
            <h2
              style={{
                fontSize: 'clamp(14px, 4.1vw, 20px)',
                fontWeight: 400,
                fontFamily: 'var(--font-serif)',
                lineHeight: 1.2,
                whiteSpace: 'nowrap'
              }}
            >
              i-<span style={{ color: 'var(--clay)' }}>Sign</span> People Leaders
            </h2>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {currentUser && (
            <div style={{ textAlign: 'right', display: 'none', minWidth: '120px' }}>
              <div style={{ fontWeight: 500, fontSize: '13px' }}>{currentUser.name}</div>
              <div style={{ fontSize: '11px', color: 'var(--mute)' }}>
                {currentUser.role === 'admin' ? 'Administrator' : `Officer #${currentUser.officerNo || ''}`}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            style={{
              background: 'var(--card)',
              border: '1px solid var(--line)',
              borderRadius: '12px',
              width: '44px',
              height: '44px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink)'
            }}
          >
            <LogOut size={18} />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            style={{
              background: 'var(--card)',
              border: '1px solid var(--line)',
              borderRadius: '12px',
              width: '44px',
              height: '44px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--ink)'
            }}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
};
