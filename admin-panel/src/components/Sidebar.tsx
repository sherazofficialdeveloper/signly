import React from 'react';
import { Home, FileText, Map, Building2, Users, Database } from 'lucide-react';

export type AdminTab = 'home' | 'reports' | 'map' | 'clients' | 'officers' | 'import';

interface SidebarProps {
  currentTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onSelectTab }) => {
  const navItems: { tab: AdminTab; label: string; icon: React.ReactNode }[] = [
    { tab: 'home', label: 'Home', icon: <Home size={16} /> },
    { tab: 'reports', label: 'Reports', icon: <FileText size={16} /> },
    { tab: 'map', label: 'Map & areas', icon: <Map size={16} /> },
    { tab: 'clients', label: 'Clients & streets', icon: <Building2 size={16} /> },
    { tab: 'officers', label: 'Officers', icon: <Users size={16} /> },
    { tab: 'import', label: 'Import', icon: <Database size={16} /> }
  ];

  return (
    <nav
      aria-label="People Leaders sections"
      role="tablist"
      className="admin-nav"
      style={{
        maxWidth: '1180px',
        width: '100%',
        margin: '0 auto',
        padding: '10px 14px',
        display: 'flex',
        gap: '8px',
        overflowX: 'auto',
        borderBottom: '1px solid var(--line)'
      }}
    >
      {navItems.map((item) => {
        const isActive = currentTab === item.tab;
        return (
          <button
            key={item.tab}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectTab(item.tab)}
            className={`btn ${isActive ? '' : 'btn-secondary'}`}
            style={{
              whiteSpace: 'nowrap',
              minHeight: '44px',
              borderRadius: '12px',
              padding: '0 16px',
              fontSize: '15px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              flexShrink: 0
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
