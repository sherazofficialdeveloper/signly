import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Api } from '../services/api';
import { Area, Client, Report, User } from '../types';
import { DateSelect } from '../components/DateSelect';
import { CoverageMap } from '../components/CoverageMap';

const ALL_RULES = [
  'No Stopping',
  'No Parking',
  '1/4P',
  '1/2P',
  '1P',
  '1P Meter',
  '2P',
  '2P Meter',
  '3P',
  '4P',
  'Loading Zone',
  'Bus Zone',
  'Taxi Zone',
  'Permit Zone',
  'Disabled Parking',
  'P',
  'Speed Limit',
  'Give Way',
  'Custom'
];

const SIGN_TYPES = ['Parking Restrictions', 'Speed Limit', 'Directional', 'Warning', 'Other'];

export const MapPage: React.FC = () => {
  const [reports, setReports] = useState<Report[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [coverage, setCoverage] = useState<any[]>([]);
  const [suburbsList, setSuburbsList] = useState<string[]>([]);
  const [clientsList, setClientsList] = useState<Client[]>([]);
  const [officersList, setOfficersList] = useState<User[]>([]);

  // Filter state (matching mobile PeopleLeadersScreen)
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [suburb, setSuburb] = useState('');
  const [condition, setCondition] = useState('');
  const [officerName, setOfficerName] = useState('');
  const [officerNo, setOfficerNo] = useState('');
  const [signType, setSignType] = useState('');
  const [paymentAreaNo, setPaymentAreaNo] = useState('');

  // Drawing & Area form state
  const [isDrawing, setIsDrawing] = useState(false);
  const [points, setPoints] = useState<[number, number][]>([]);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [areaCode, setAreaCode] = useState('');
  const [areaName, setAreaName] = useState('');
  const [selectedSuburbs, setSelectedSuburbs] = useState<string[]>([]);
  const [showSuburbPicker, setShowSuburbPicker] = useState(false);

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    try {
      const [repsRes, areasRes, covRes, subsRes, cliRes, usrRes] = await Promise.all([
        Api.getReports({ limit: 500 }),
        Api.getAreas(),
        Api.getAreaCoverage(),
        Api.getSuburbs(),
        Api.getClients(),
        Api.getUsers()
      ]);

      if (repsRes.success) setReports(repsRes.data || []);
      if (areasRes.success) setAreas(areasRes.data || []);
      if (covRes.success) setCoverage(covRes.data || []);
      if (subsRes.success) setSuburbsList(subsRes.suburbs || []);
      if (cliRes.success) setClientsList(cliRes.data || []);
      if (usrRes.success) setOfficersList((usrRes.data || []).filter((u) => u.role === 'officer'));
    } catch (e) {
      console.error('Failed to load map data:', e);
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const d = (r.submitted || r.created || '').slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      if (clientFilter && r.client !== clientFilter) return false;
      if (suburb && r.suburb !== suburb) return false;
      if (condition && !(r.signs || []).some((s) => (s.conds || []).some((c) => c.rule === condition))) return false;
      if (officerName && (r.officer?.name || '') !== officerName) return false;
      if (officerNo.trim() && !(r.officer?.no || '').toLowerCase().includes(officerNo.trim().toLowerCase())) return false;
      if (signType && !(r.signs || []).some((s) => s.type === signType)) return false;
      if (paymentAreaNo && (r.paymentAreaNo || r.areaCode || '') !== paymentAreaNo) return false;
      return true;
    });
  }, [reports, fromDate, toDate, clientFilter, suburb, condition, officerName, officerNo, signType, paymentAreaNo]);

  const validGpsReports = useMemo(() => {
    return filteredReports
      .map((r) => {
        if (r.gpsCoords && r.gpsCoords.lat) {
          return { r, lat: r.gpsCoords.lat, lng: r.gpsCoords.lng };
        }
        if (r.gps) {
          const m = /(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/.exec(r.gps);
          if (m) return { r, lat: parseFloat(m[1]), lng: parseFloat(m[2]) };
        }
        return null;
      })
      .filter((x): x is { r: Report; lat: number; lng: number } => x !== null);
  }, [filteredReports]);

  const handleAddDraftPoint = useCallback((point: [number, number]) => {
    setPoints((prev) => [...prev, point]);
  }, []);

  const handleEditArea = useCallback((area: Area) => {
    setEditingCode(area.code);
    setAreaCode(area.code);
    setAreaName(area.name || '');
    setSelectedSuburbs(area.suburbs || []);
    setPoints(area.poly && area.poly.length >= 3 ? area.poly : []);
    setIsDrawing(false);
  }, []);

  const resetAreaForm = () => {
    setEditingCode(null);
    setIsDrawing(false);
    setPoints([]);
    setAreaCode('');
    setAreaName('');
    setSelectedSuburbs([]);
    setShowSuburbPicker(false);
  };

  const generateRandom5Digit = () => {
    let code: string;
    do {
      code = String(Math.floor(10000 + Math.random() * 90000));
    } while (areas.some((a) => a.code === code));
    setAreaCode(code);
  };

  const toggleSuburb = (sub: string) => {
    setSelectedSuburbs((prev) => (prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]));
  };

  const handleSaveArea = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = areaCode.trim();
    if (!/^\d{5}$/.test(trimmedCode)) {
      alert('Area code must be exactly 5 digits');
      return;
    }

    const payload = {
      name: areaName.trim() || `Area ${trimmedCode}`,
      suburbs: selectedSuburbs,
      poly: points.length >= 3 ? points : null
    };

    try {
      if (editingCode) {
        await Api.updateArea(editingCode, payload);
        alert(`Area ${editingCode} updated successfully!`);
      } else {
        await Api.createArea({
          code: trimmedCode,
          ...payload
        });
        alert(`Area ${trimmedCode} saved successfully!`);
      }

      resetAreaForm();
      loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to save area');
    }
  };

  const handleDeleteArea = async (code: string) => {
    if (!window.confirm(`Delete area ${code}?`)) return;
    try {
      await Api.deleteArea(code);
      if (editingCode === code) {
        resetAreaForm();
      }
      loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to delete area');
    }
  };

  const handleClearFilters = () => {
    setFromDate('');
    setToDate('');
    setClientFilter('');
    setSuburb('');
    setCondition('');
    setOfficerName('');
    setOfficerNo('');
    setSignType('');
    setPaymentAreaNo('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
      {/* Filters Card (100% Parity with Mobile Map & areas) */}
      <div className="card" style={{ padding: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                From date
              </label>
              <DateSelect value={fromDate} onChange={setFromDate} ariaLabel="From date" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                To date
              </label>
              <DateSelect value={toDate} onChange={setToDate} ariaLabel="To date" />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
              Client
            </label>
            <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} style={{ width: '100%' }}>
              <option value="">All clients</option>
              {clientsList.map((c) => (
                <option key={c._id || c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                Suburb
              </label>
              <select value={suburb} onChange={(e) => setSuburb(e.target.value)} style={{ width: '100%' }}>
                <option value="">All suburbs</option>
                {suburbsList.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                Restriction
              </label>
              <select value={condition} onChange={(e) => setCondition(e.target.value)} style={{ width: '100%' }}>
                <option value="">All restrictions</option>
                {ALL_RULES.map((rule) => (
                  <option key={rule} value={rule}>
                    {rule}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                Officer name
              </label>
              <select value={officerName} onChange={(e) => setOfficerName(e.target.value)} style={{ width: '100%' }}>
                <option value="">All officers</option>
                {officersList.map((o) => (
                  <option key={o._id || o.name} value={o.name}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                Officer number
              </label>
              <input
                type="text"
                value={officerNo}
                onChange={(e) => setOfficerNo(e.target.value)}
                placeholder="e.g. 1042"
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                Sign type
              </label>
              <select value={signType} onChange={(e) => setSignType(e.target.value)} style={{ width: '100%' }}>
                <option value="">All types</option>
                {SIGN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                Payment Area No
              </label>
              <select value={paymentAreaNo} onChange={(e) => setPaymentAreaNo(e.target.value)} style={{ width: '100%' }}>
                <option value="">All areas</option>
                {areas.map((a) => (
                  <option key={a._id || a.code} value={a.code}>
                    {a.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <button type="button" onClick={handleClearFilters} className="btn btn-secondary btn-sm">
              Clear filters
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Split: 1 col on mobile (<900px), 2 cols on desktop */}
      <div className="grid-split-map">
        {/* Coverage Map Card */}
        <div className="card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <h3 style={{ fontSize: '18px', margin: 0 }}>Coverage map</h3>
            <span style={{ fontSize: '12px', color: 'var(--mute)', whiteSpace: 'nowrap' }}>
              {validGpsReports.length} GPS points
            </span>
          </div>

          {isDrawing && (
            <div style={{ color: 'var(--clay)', fontWeight: 600, fontSize: '12px' }}>
              Click street map to place polygon vertices ({points.length} points{points.length < 3 ? ' — need at least 3' : ''})
            </div>
          )}

          <CoverageMap
            areas={areas}
            gpsPoints={validGpsReports}
            isDrawing={isDrawing}
            draftPoints={points}
            editingCode={editingCode}
            onAddDraftPoint={handleAddDraftPoint}
            onChangeDraftPoints={setPoints}
            onSelectArea={handleEditArea}
          />

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setIsDrawing((d) => !d)}
              className={`btn btn-sm ${isDrawing ? 'btn-danger' : 'btn-secondary'}`}
            >
              {isDrawing ? 'Stop drawing' : points.length >= 3 ? 'Redraw / add points' : 'Draw new area'}
            </button>
            {points.length > 0 && (
              <>
                <button type="button" onClick={() => setPoints((p) => p.slice(0, -1))} className="btn btn-secondary btn-sm">
                  Undo point
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPoints([]);
                    setIsDrawing(false);
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  Clear polygon
                </button>
              </>
            )}
          </div>
        </div>

        {/* Add / edit area + Area coverage */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
          <form onSubmit={handleSaveArea} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <h3 style={{ fontSize: '18px', margin: 0 }}>
                {editingCode ? `Edit area ${editingCode}` : 'Add / edit area'}
              </h3>
              {editingCode && (
                <button type="button" onClick={resetAreaForm} className="btn btn-secondary btn-sm">
                  Cancel edit
                </button>
              )}
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                5-digit Payment area number
              </label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  maxLength={5}
                  placeholder="e.g. 10001"
                  value={areaCode}
                  disabled={Boolean(editingCode)}
                  onChange={(e) => setAreaCode(e.target.value.replace(/\D/g, ''))}
                  required
                  style={{ flex: 1, minWidth: 0, width: '100%' }}
                />
                {!editingCode && (
                  <button
                    type="button"
                    onClick={generateRandom5Digit}
                    className="btn btn-secondary btn-sm"
                    style={{ flexShrink: 0 }}
                  >
                    Auto
                  </button>
                )}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                Name (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Armstrong Creek North"
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                Suburbs in area ({selectedSuburbs.length} selected)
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
                    maxHeight: '150px',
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

            <button type="submit" className="btn" style={{ width: '100%' }}>
              {editingCode ? 'Update area' : 'Save area'}
            </button>
          </form>

          <div className="card" style={{ padding: '16px' }}>
            <h3 style={{ fontSize: '18px', marginBottom: '10px' }}>Area coverage</h3>

            {coverage.length === 0 ? (
              <p style={{ color: 'var(--mute)', fontSize: '13px', margin: 0 }}>
                No areas yet. Create one above; every area gets its own 5-digit number.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {coverage.map((c) => (
                  <div
                    key={c.code}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '10px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--card-subtle)',
                      border: '1px solid var(--line)'
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>
                        <span style={{ fontFamily: 'monospace' }}>{c.code}</span> · {c.name}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--mute)' }}>
                        {c.doneStreets} / {c.totalStreets} streets · {c.percentage}%
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => {
                          const match = areas.find((a) => a.code === c.code);
                          if (match) handleEditArea(match);
                        }}
                        className="btn btn-secondary btn-sm"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteArea(c.code)}
                        className="btn btn-secondary btn-sm"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
