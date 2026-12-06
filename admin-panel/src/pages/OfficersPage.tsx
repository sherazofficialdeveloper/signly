import React, { useEffect, useState } from 'react';
import { Api } from '../services/api';
import { User } from '../types';
import { Users, CheckCircle2, XCircle } from 'lucide-react';

export const OfficersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOfficers();
  }, []);

  const loadOfficers = async () => {
    try {
      setLoading(true);
      const res = await Api.getUsers();
      if (res.success) setUsers(res.data);
      if (res.success) setUsers(res.data.filter((u) => u.role === 'officer'));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h2 style={{ fontSize: '24px' }}>Officers</h2>
        <p style={{ color: 'var(--mute)', fontSize: '13px' }}>
          Officer logins are created and managed in <b>Admin Control</b> (bottom of the sign-in page in the i-Sign app).
        </p>
      </div>

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <Users size={18} style={{ color: 'var(--clay)' }} />
          <h3 style={{ fontSize: '18px' }}>Field Officers ({users.filter((u) => u.role === 'officer').length})</h3>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '24px', color: 'var(--mute)' }}>Loading officers...</div>
        ) : users.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px', color: 'var(--mute)' }}>No officers yet</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {users.map((u) => (
              <div
                key={u._id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  padding: '12px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--card-subtle)',
                  border: '1px solid var(--line)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 200px' }}>
                  {u.avatar ? (
                    <img
                      src={u.avatar}
                      alt={u.name}
                      style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--line)', flexShrink: 0 }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--card)',
                        border: '1px solid var(--line)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 600,
                        fontSize: '14px',
                        flexShrink: 0
                      }}
                    >
                      {u.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: 'var(--ink)' }}>
                      {u.name} {u.officerNo ? <span style={{ color: 'var(--mute)', fontWeight: 400 }}>#{u.officerNo}</span> : null}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--mute)', wordBreak: 'break-all' }}>
                      {u.username || u.email || '–'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '12px',
                      color: u.isActive ? 'var(--green)' : 'var(--red)'
                    }}
                  >
                    {u.isActive ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    <span>{u.isActive ? 'Active' : 'Inactive'}</span>
                  </span>
                  <span className="badge badge-green">{u.reportsCount || 0} reports</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
