import React, { useEffect, useState } from 'react';
import { Api } from '../services/api';
import { BreakdownItem, DashboardStats } from '../types';

interface HomePageProps {
  onNavigateTab: (tab: any) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigateTab }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [bySuburb, setBySuburb] = useState<BreakdownItem[]>([]);
  const [byOfficer, setByOfficer] = useState<BreakdownItem[]>([]);
  const [byRestriction, setByRestriction] = useState<BreakdownItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const res = await Api.getDashboardStats();
      if (res.success) {
        setStats(res.stats);
        setBySuburb(res.breakdowns.bySuburb || []);
        const serverByOfficer = res.breakdowns.byOfficer || [];
        const serverByRestriction = res.breakdowns.byRestriction || [];

        if (serverByOfficer.length > 0) {
          setByOfficer(serverByOfficer);
        }
        if (serverByRestriction.length > 0) {
          setByRestriction(serverByRestriction);
        }

        if (
          res.stats.totalReports > 0 &&
          (serverByOfficer.length === 0 || serverByRestriction.length === 0)
        ) {
          const reportsRes = await Api.getReports({});
          if (reportsRes.success && Array.isArray(reportsRes.data)) {
            const cutoff = Date.now() - 60 * 24 * 60 * 60 * 1000;
            const officerCounts: Record<string, number> = {};
            const restrictionCounts: Record<string, number> = {};
            reportsRes.data.forEach((r) => {
              const dt = new Date(r.submitted || r.created || '').getTime();
              if (!isNaN(dt) && dt < cutoff) return;

              const offName = r.officer?.name || 'Unassigned';
              officerCounts[offName] = (officerCounts[offName] || 0) + 1;

              r.signs?.forEach((s: any) =>
                s.conds?.forEach((c: any) => {
                  if (!c?.rule) return;
                  const label =
                    c.rule === 'Custom'
                      ? c.custom || 'Custom'
                      : c.rule === 'Speed Limit'
                        ? `Speed Limit ${c.speed || '60'}`
                        : c.rule;
                  restrictionCounts[label] = (restrictionCounts[label] || 0) + 1;
                })
              );
            });
            if (serverByOfficer.length === 0) {
              setByOfficer(
                Object.entries(officerCounts)
                  .map(([name, count]) => ({ name, count }))
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 12)
              );
            }
            if (serverByRestriction.length === 0) {
              setByRestriction(
                Object.entries(restrictionCounts)
                  .map(([name, count]) => ({ name, count }))
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 12)
              );
            }
          }
        } else if (res.stats.totalReports === 0) {
          setByOfficer([]);
          setByRestriction([]);
        }
      }
    } catch (err) {
      console.error('Failed to load dashboard statistics:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderBreakdownCard = (
    title: string,
    items: BreakdownItem[],
    emptyText: string,
    targetTab: string
  ) => (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <h3 style={{ fontSize: '18px', margin: 0 }}>{title}</h3>
        <button
          type="button"
          onClick={() => onNavigateTab(targetTab)}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--clay)',
            fontSize: '12px',
            fontWeight: 500,
            cursor: 'pointer'
          }}
        >
          View →
        </button>
      </div>

      {items.length === 0 ? (
        <p style={{ color: 'var(--mute)', fontSize: '13px' }}>{emptyText}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {items.slice(0, 10).map((item) => (
            <div
              key={item.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '4px 0',
                fontSize: '14px'
              }}
            >
              <span style={{ color: 'var(--ink)' }}>{item.name}</span>
              <span style={{ fontWeight: 700, color: 'var(--ink)' }}>{item.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Hero Welcome (Matching Mobile PeopleLeadersScreen) */}
      <div style={{ textAlign: 'center', padding: '14px 0 4px 0' }}>
        <svg
          width="76"
          height="76"
          viewBox="0 0 1254 1254"
          aria-label="i-Sign"
          style={{ borderRadius: '18px', marginBottom: '8px' }}
        >
          <rect width="1254" height="1254" rx="236" fill="#D97757" />
          <g fill="#F5F4ED">
            <ellipse cx="626" cy="506.5" rx="346" ry="337.5" />
            <path d="M577 820H676V1035C676 1062 654 1084 626.5 1084S577 1062 577 1035Z" />
          </g>
          <path
            fill="#C15F3C"
            d="M630 284C735 284 802 332 816 365C819 372 820 378 820 385C820 409 800 428 775 428C759 428 746 421 737 410C716 383 680 365 630 365C572 365 529 388 529 420C529 447 555 457 600 464L694 480C783 496 834 529 834 598C834 677 747 739 632 739C537 739 466 700 438 650C432 640 429 632 429 623C429 599 449 579 473 579C492 579 508 589 516 605C533 638 576 660 632 660C692 660 736 635 736 605C736 580 713 570 668 563L575 547C486 531 432 494 432 426C432 346 516 284 630 284Z"
          />
        </svg>

        <h1 style={{ fontSize: '36px', fontWeight: 400, fontFamily: 'var(--font-serif)', margin: 0 }}>
          i-<span style={{ color: 'var(--clay)' }}>Sign</span>
        </h1>
        <p style={{ color: 'var(--mute)', fontSize: '13px', marginTop: '4px' }}>
          Parking &amp; Road Signs Data – Back-end Management
        </p>
        <p style={{ color: 'var(--mute)', fontSize: '12px', marginTop: '2px' }}>(Last 60 days)</p>
      </div>

      {/* 2x2 Mobile / 4-col Desktop KPI Cards */}
      <div className="grid-kpi">
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '28px', fontFamily: 'var(--font-serif)', color: 'var(--clay)', lineHeight: 1.1 }}>
            {loading ? '...' : stats?.totalReports ?? 0}
          </div>
          <div style={{ color: 'var(--mute)', fontSize: '13px', marginTop: '4px' }}>Reports</div>
        </div>
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '28px', fontFamily: 'var(--font-serif)', color: 'var(--clay)', lineHeight: 1.1 }}>
            {loading ? '...' : stats?.suburbsCovered ?? 0}
          </div>
          <div style={{ color: 'var(--mute)', fontSize: '13px', marginTop: '4px' }}>Suburbs covered</div>
        </div>
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '28px', fontFamily: 'var(--font-serif)', color: 'var(--clay)', lineHeight: 1.1 }}>
            {loading ? '...' : stats?.activeOfficers ?? 0}
          </div>
          <div style={{ color: 'var(--mute)', fontSize: '13px', marginTop: '4px' }}>Officers</div>
        </div>
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '28px', fontFamily: 'var(--font-serif)', color: 'var(--clay)', lineHeight: 1.1 }}>
            {loading ? '...' : stats?.areasDefined ?? 0}
          </div>
          <div style={{ color: 'var(--mute)', fontSize: '13px', marginTop: '4px' }}>Areas</div>
        </div>
      </div>

      {/* Breakdown Grids */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '16px' }}>
        {renderBreakdownCard('Reports by suburb', bySuburb, 'No reports registered yet.', 'reports')}
        {renderBreakdownCard('Reports by officer', byOfficer, 'No officers registered yet.', 'officers')}
        {renderBreakdownCard('Top restrictions', byRestriction, 'No restrictions recorded in the last 60 days.', 'reports')}
      </div>
    </div>
  );
};
