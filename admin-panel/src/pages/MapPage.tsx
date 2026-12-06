import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Api } from '../services/api';
import { Area, Client, Report, User } from '../types';
import { DateSelect } from '../components/DateSelect';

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
  const [areaCode, setAreaCode] = useState('');
  const [areaName, setAreaName] = useState('');
  const [selectedSuburbs, setSelectedSuburbs] = useState<string[]>([]);
  const [showSuburbPicker, setShowSuburbPicker] = useState(false);

  const mapSvgRef = useRef<SVGSVGElement | null>(null);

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
      if (paymentAreaNo && (r.areaCode || '') !== paymentAreaNo) return false;
      return true;
    });
  }, [reports, fromDate, toDate, clientFilter, suburb, condition, officerName, officerNo, signType, paymentAreaNo]);

  const validGpsReports = filteredReports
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

  const W = 800;
  const H = 420;

  const allCoords: [number, number][] = [
    ...validGpsReports.map((p) => [p.lat, p.lng] as [number, number]),
    ...areas.flatMap((a) => a.poly || []),
    ...points
  ];

  const defaultCenter = [-38.1499, 144.3617];
  let minLat = defaultCenter[0] - 0.05;
  let maxLat = defaultCenter[0] + 0.05;
  let minLng = defaultCenter[1] - 0.06;
  let maxLng = defaultCenter[1] + 0.06;

  if (allCoords.length > 0) {
    const lats = allCoords.map((c) => c[0]);
    const lngs = allCoords.map((c) => c[1]);
    minLat = Math.min(...lats);
    maxLat = Math.max(...lats);
    minLng = Math.min(...lngs);
    maxLng = Math.max(...lngs);
  }

  const padLat = Math.max(0.005, (maxLat - minLat) * 0.1);
  const padLng = Math.max(0.005, (maxLng - minLng) * 0.1);
  minLat -= padLat;
  maxLat += padLat;
  minLng -= padLng;
  maxLng += padLng;

  const avgLat = (minLat + maxLat) / 2;
  const k = Math.cos((avgLat * Math.PI) / 180);
  const scale = Math.min(W / ((maxLng - minLng) * k), H / (maxLat - minLat));
  const ox = (W - (maxLng - minLng) * k * scale) / 2;
  const oy = (H - (maxLat - minLat) * scale) / 2;

  const project = (lat: number, lng: number): [number, number] => {
    const x = ox + (lng - minLng) * k * scale;
    const y = H - oy - (lat - minLat) * scale;
    return [x, y];
  };

  const unproject = (x: number, y: number): [number, number] => {
    const lng = (x - ox) / (k * scale) + minLng;
    const lat = (H - oy - y) / scale + minLat;
    return [lat, lng];
  };

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDrawing) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const [lat, lng] = unproject(x, y);
    setPoints((prev) => [...prev, [lat, lng]]);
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
    if (!/^\d{5}$/.test(areaCode.trim())) {
      alert('Area code must be exactly 5 digits');
      return;
    }

    try {
      await Api.createArea({
        code: areaCode.trim(),
        name: areaName.trim() || `Area ${areaCode.trim()}`,
        suburbs: selectedSuburbs,
        poly: points.length >= 3 ? points : null
      });

      alert(`Area ${areaCode} saved successfully!`);
      setIsDrawing(false);
      setPoints([]);
      setAreaCode('');
      setAreaName('');
      setSelectedSuburbs([]);
      setShowSuburbPicker(false);
      loadAll();
    } catch (err: any) {
      alert(err.message || 'Failed to save area');
    }
  };

  const handleDeleteArea = async (code: string) => {
    if (!window.confirm(`Delete area ${code}?`)) return;
    try {
      await Api.deleteArea(code);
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
              Click map to place polygon vertices ({points.length} points)
            </div>
          )}

          <svg
            ref={mapSvgRef}
            viewBox={`0 0 ${W} ${H}`}
            onClick={handleMapClick}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              backgroundColor: 'var(--card-subtle)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--line)',
              cursor: isDrawing ? 'crosshair' : 'default'
            }}
          >
            <defs>
              <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
                <path d="M 60 0 L 0 0 0 60" fill="none" stroke="var(--line)" strokeWidth="0.6" strokeDasharray="3 3" />
              </pattern>
            </defs>
            <rect width={W} height={H} fill="url(#grid)" />

            {areas.map((area) => {
              if (!area.poly || area.poly.length < 3) return null;
              const polyPoints = area.poly.map((p) => project(p[0], p[1]).join(',')).join(' ');
              return (
                <polygon
                  key={area.code}
                  points={polyPoints}
                  fill="var(--clay)"
                  fillOpacity="0.14"
                  stroke="var(--clay)"
                  strokeWidth="2"
                />
              );
            })}

            {points.length > 0 && (
              <polyline
                points={points.map((p) => project(p[0], p[1]).join(',')).join(' ')}
                fill="none"
                stroke="var(--red)"
                strokeWidth="2.5"
                strokeDasharray="4 2"
              />
            )}
            {points.map((p, idx) => {
              const [px, py] = project(p[0], p[1]);
              return <circle key={idx} cx={px} cy={py} r="4" fill="var(--red)" />;
            })}

            {validGpsReports.map(({ r, lat, lng }) => {
              const [px, py] = project(lat, lng);
              return (
                <g key={r.ref}>
                  <circle cx={px} cy={py} r="14" fill="var(--clay)" fillOpacity="0.22" />
                  <circle cx={px} cy={py} r="3.5" fill="var(--clay)" />
                </g>
              );
            })}
          </svg>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setIsDrawing(!isDrawing)}
              className={`btn btn-sm ${isDrawing ? 'btn-danger' : 'btn-secondary'}`}
            >
              {isDrawing ? 'Stop drawing' : 'Draw new area'}
            </button>
            {isDrawing && points.length > 0 && (
              <button type="button" onClick={() => setPoints((p) => p.slice(0, -1))} className="btn btn-secondary btn-sm">
                Undo point
              </button>
            )}
          </div>
        </div>

        {/* Add / edit area + Area coverage */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
          <form onSubmit={handleSaveArea} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ fontSize: '18px', margin: 0 }}>Add / edit area</h3>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
                5-digit area number
              </label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  maxLength={5}
                  placeholder="e.g. 10001"
                  value={areaCode}
                  onChange={(e) => setAreaCode(e.target.value.replace(/\D/g, ''))}
                  required
                  style={{ flex: 1, minWidth: 0, width: '100%' }}
                />
                <button
                  type="button"
                  onClick={generateRandom5Digit}
                  className="btn btn-secondary btn-sm"
                  style={{ flexShrink: 0 }}
                >
                  Auto
                </button>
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
              Save area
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
                    <button
                      type="button"
                      onClick={() => handleDeleteArea(c.code)}
                      className="btn btn-secondary btn-sm"
                      style={{ flexShrink: 0 }}
                    >
                      Remove
                    </button>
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
