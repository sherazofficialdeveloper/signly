import React, { useEffect, useState } from 'react';
import { Api } from '../services/api';
import { Client, Report } from '../types';
import suburbsJson from '../constants/suburbsData.json';

const SUBURB_STREETS: Record<string, string[]> = suburbsJson as Record<string, string[]>;

export const ClientsPage: React.FC = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [suburbsList, setSuburbsList] = useState<string[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [name, setName] = useState('');
  const [selectedSuburbs, setSelectedSuburbs] = useState<string[]>([]);
  const [showSuburbPicker, setShowSuburbPicker] = useState(false);
  const [expandedSuburb, setExpandedSuburb] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    try {
      setLoading(true);
      const [cliRes, subRes, repRes] = await Promise.all([
        Api.getClients(),
        Api.getSuburbs(),
        Api.getReports({ limit: 500 })
      ]);
      if (cliRes.success) setClients(cliRes.data || []);
      if (subRes.success) setSuburbsList(subRes.suburbs || []);
      if (repRes.success) setReports(repRes.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const toggleSuburb = (sub: string) => {
    setSelectedSuburbs((prev) => (prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]));
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      await Api.createClient({
        name: name.trim(),
        suburbs: selectedSuburbs.length > 0 ? selectedSuburbs : suburbsList
      });

      setName('');
      setSelectedSuburbs([]);
      setShowSuburbPicker(false);
      loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to create client');
    }
  };

  const handleDeleteClient = async (id: string, clientName: string) => {
    if (!window.confirm(`Delete client "${clientName}"?`)) return;
    try {
      await Api.deleteClient(id || clientName);
      loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to delete client');
    }
  };

  return (
    <div className="grid-split-clients">
      {/* Add client Card (matching Mobile PeopleLeadersScreen) */}
      <div>
        <form onSubmit={handleCreateClient} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ fontSize: '18px', margin: 0 }}>Add client</h3>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
              Client name
            </label>
            <input
              type="text"
              placeholder="e.g. City of Greater Geelong"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
              Suburbs ({selectedSuburbs.length} selected)
            </label>
            <button
              type="button"
              onClick={() => setShowSuburbPicker((v) => !v)}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--line)',
                backgroundColor: 'var(--card)',
                color: selectedSuburbs.length ? 'var(--ink)' : 'var(--mute)',
                fontSize: '14px'
              }}
            >
              {selectedSuburbs.length ? selectedSuburbs.join(', ') : 'Tap to toggle suburbs'}
            </button>

            {showSuburbPicker && (
              <div
                style={{
                  marginTop: '6px',
                  maxHeight: '160px',
                  overflowY: 'auto',
                  padding: '8px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--line)',
                  backgroundColor: 'var(--card-subtle)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px'
                }}
              >
                {suburbsList.map((s) => {
                  const active = selectedSuburbs.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleSuburb(s)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        border: `1px solid ${active ? 'var(--clay)' : 'var(--line)'}`,
                        backgroundColor: active ? 'var(--clay)' : 'var(--card)',
                        color: active ? '#FFFFFF' : 'var(--ink)'
                      }}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button type="submit" className="btn" style={{ width: '100%', marginTop: '4px' }}>
            Save client
          </button>
        </form>
      </div>

      {/* Client Cards (matching Mobile PeopleLeadersScreen 100%) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: '24px', color: 'var(--mute)' }}>
            Loading clients...
          </div>
        ) : clients.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '24px', color: 'var(--mute)' }}>
            No clients registered.
          </div>
        ) : (
          clients.map((c) => (
            <div key={c._id || c.name} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', marginBottom: '2px' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 style={{ fontSize: '17px', margin: 0, lineHeight: 1.25 }}>{c.name}</h3>
                  <div style={{ fontSize: '12px', color: 'var(--mute)', marginTop: '2px' }}>
                    {c.suburbs?.length || 0} suburbs
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteClient(c._id || '', c.name)}
                  className="btn btn-secondary btn-sm"
                  style={{ flexShrink: 0 }}
                >
                  Remove
                </button>
              </div>

              {(c.suburbs || []).slice(0, 15).map((sub) => {
                const allStreets = SUBURB_STREETS[sub] || [];
                const doneCount = new Set(reports.filter((r) => r.suburb === sub).map((r) => r.street).filter(Boolean)).size;
                const key = `${c.name}-${sub}`;
                const open = expandedSuburb === key;
                return (
                  <div key={sub}>
                    <button
                      type="button"
                      onClick={() => setExpandedSuburb(open ? null : key)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: '2px 0',
                        textAlign: 'left',
                        width: '100%',
                        fontSize: '13px',
                        color: 'var(--ink)',
                        cursor: 'pointer'
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>
                        {open ? '▼ ' : '▶ '}
                        {sub}
                      </span>{' '}
                      <span style={{ color: 'var(--mute)' }}>
                        · {allStreets.length} streets · {doneCount} reported
                      </span>
                    </button>
                    {open && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px', paddingLeft: '14px' }}>
                        {allStreets.slice(0, 30).map((st) => (
                          <span
                            key={st}
                            style={{
                              fontSize: '11px',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--card-subtle)',
                              border: '1px solid var(--line)',
                              color: 'var(--ink)'
                            }}
                          >
                            {st}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
