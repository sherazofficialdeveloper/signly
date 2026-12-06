import React, { useEffect, useState } from 'react';
import { Api } from '../services/api';
import { User } from '../types';
import { CheckCircle2 } from 'lucide-react';

export const ImportPage: React.FC = () => {
  const [jsonText, setJsonText] = useState('');
  const [officers, setOfficers] = useState<User[]>([]);
  const [selectedOfficerNo, setSelectedOfficerNo] = useState('');
  const [importing, setImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    Api.getUsers('officer')
      .then((res) => {
        if (res.success) {
          setOfficers((res.data || []).filter((u) => u.role === 'officer' && u.isActive !== false));
        }
      })
      .catch((err) => console.error('Failed to load officers:', err));
  }, []);

  const handleImportJson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jsonText.trim()) return;

    try {
      setImporting(true);
      let parsed;
      try {
        parsed = JSON.parse(jsonText.trim());
      } catch {
        throw new Error('Invalid JSON format. Please paste a valid JSON object or array.');
      }

      const assignedOfficer = officers.find((o) => o.officerNo === selectedOfficerNo);
      const officerObj = assignedOfficer
        ? { name: assignedOfficer.name, no: assignedOfficer.officerNo || '' }
        : undefined;

      const res = await Api.importReports(parsed, officerObj);
      setStatusMessage(res.message);
      setJsonText('');
    } catch (err: any) {
      alert(err.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '800px', margin: '0 auto', width: '100%' }}>
      {statusMessage && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px 16px',
            backgroundColor: 'var(--green-bg)',
            color: 'var(--green)',
            borderRadius: 'var(--radius-sm)',
            fontWeight: 500
          }}
        >
          <CheckCircle2 size={18} />
          <span>{statusMessage}</span>
        </div>
      )}

      <form onSubmit={handleImportJson} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h3 style={{ fontSize: '18px', margin: 0 }}>Import reports from the app</h3>

        <p style={{ color: 'var(--mute)', fontSize: '13px', margin: 0 }}>
          In the i-Sign app, open a submitted report and copy its “Backend record (JSON)”. Paste one record, or an array of records, here.
        </p>

        <div>
          <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
            Assign to officer
          </label>
          <select
            value={selectedOfficerNo}
            onChange={(e) => setSelectedOfficerNo(e.target.value)}
            style={{ width: '100%' }}
          >
            <option value="">Unassigned</option>
            {officers.map((o) => (
              <option key={o.officerNo || o._id} value={o.officerNo || ''}>
                {o.name} {o.officerNo ? `#${o.officerNo}` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
            JSON
          </label>
          <textarea
            rows={5}
            placeholder='{"ref":"...","code":"SGN-...","client":"..."}'
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            required
            style={{ width: '100%', fontFamily: 'monospace', fontSize: '12px' }}
          />
        </div>

        <button type="submit" className="btn" disabled={importing} style={{ width: '100%', marginTop: '4px' }}>
          {importing ? 'Importing...' : 'Import'}
        </button>
      </form>
    </div>
  );
};
