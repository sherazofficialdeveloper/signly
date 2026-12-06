import React, { useEffect, useMemo, useState } from 'react';
import { Api } from '../services/api';
import {
  Download,
  Search,
  RotateCcw,
  QrCode,
  ExternalLink,
  Copy,
  ShieldOff,
  RefreshCw,
  FileText,
  MapPin
} from 'lucide-react';
import { Area, Client, Condition, Report, User } from '../types';
import { CloseButton } from '../components/CloseButton';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { QRCodeView } from '../components/QRCodeView';
import { DateSelect } from '../components/DateSelect';
import { SignPlate, getDayText, getTimeText } from '../components/SignPlate';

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

const getRuleLabel = (c: Condition) => {
  if (!c?.rule) return '';
  if (c.rule === 'Custom') return c.custom || 'Custom';
  if (c.rule === 'Speed Limit') return `Speed Limit ${c.speed || '60'}`;
  return c.rule;
};

const getPhotoSrc = (photoUrl: string) =>
  photoUrl.startsWith('http') || photoUrl.startsWith('data:')
    ? photoUrl
    : `http://localhost:5000${photoUrl}`;

export const ReportsPage: React.FC = () => {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [showModalQr, setShowModalQr] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [csvNotification, setCsvNotification] = useState<{ filename: string; url: string } | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [qrAlert, setQrAlert] = useState<{ title: string; message: string } | null>(null);
  const [qrBusyRef, setQrBusyRef] = useState<string | null>(null);

  const [suburbsList, setSuburbsList] = useState<string[]>([]);
  const [clientsList, setClientsList] = useState<Client[]>([]);
  const [officersList, setOfficersList] = useState<User[]>([]);
  const [areasList, setAreasList] = useState<Area[]>([]);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [suburb, setSuburb] = useState('');
  const [condition, setCondition] = useState('');
  const [officerName, setOfficerName] = useState('');
  const [officerNo, setOfficerNo] = useState('');
  const [signType, setSignType] = useState('');
  const [paymentAreaNo, setPaymentAreaNo] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadFilterOptions();
    loadReports();
  }, []);

  useEffect(() => {
    if (!selectedReport) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !previewPhoto) {
        setSelectedReport(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedReport, previewPhoto]);

  const loadFilterOptions = async () => {
    try {
      const [subRes, cliRes, usrRes, areaRes] = await Promise.all([
        Api.getSuburbs(),
        Api.getClients(),
        Api.getUsers(),
        Api.getAreas()
      ]);
      if (subRes.success) setSuburbsList(subRes.suburbs || []);
      if (cliRes.success) setClientsList(cliRes.data || []);
      if (usrRes.success) setOfficersList((usrRes.data || []).filter((u) => u.role === 'officer'));
      if (areaRes.success) setAreasList(areaRes.data || []);
    } catch (e) {
      console.error('Failed to load filter options:', e);
    }
  };

  const loadReports = async (
    overrides?: Partial<{ fromDate: string; toDate: string; suburb: string; condition: string; search: string }>
  ) => {
    try {
      setLoading(true);
      const res = await Api.getReports({
        fromDate: overrides?.fromDate ?? fromDate,
        toDate: overrides?.toDate ?? toDate,
        suburb: overrides?.suburb ?? suburb,
        condition: overrides?.condition ?? condition,
        search: overrides?.search ?? search
      });
      if (res.success) {
        setReports(res.data || []);
      }
    } catch (err) {
      console.error('Failed to load reports:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (clientFilter && r.client !== clientFilter) return false;
      if (officerName && (r.officer?.name || '') !== officerName) return false;
      if (officerNo.trim()) {
        const q = officerNo.trim().toLowerCase();
        if (!(r.officer?.no || '').toLowerCase().includes(q)) return false;
      }
      if (signType && !(r.signs || []).some((s) => s.type === signType)) return false;
      if (paymentAreaNo && (r.areaCode || '') !== paymentAreaNo) return false;
      return true;
    });
  }, [reports, clientFilter, officerName, officerNo, signType, paymentAreaNo]);

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    loadReports();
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
    setSearch('');
    loadReports({ fromDate: '', toDate: '', suburb: '', condition: '', search: '' });
  };

  const triggerFileOpen = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const notifyWebDownload = (filename: string, url: string, kind: string) => {
    setCsvNotification({ filename, url });
    if ('Notification' in window) {
      const notify = () => {
        const n = new Notification(`${kind} Ready`, {
          body: `${filename} — Click to open`
        });
        n.onclick = () => {
          window.focus();
          window.open(url, '_blank');
        };
      };
      if (Notification.permission === 'granted') {
        notify();
      } else if (Notification.permission === 'default') {
        Notification.requestPermission().then((perm) => {
          if (perm === 'granted') notify();
        });
      }
    }
  };

  const esc = (s: any) =>
    String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c));

  const openPrintPdfHtml = (html: string, filename: string) => {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    notifyWebDownload(filename, blobUrl, 'PDF Report');
    const win = window.open(blobUrl, '_blank');
    if (win) {
      win.onload = () => {
        setTimeout(() => win.print(), 250);
      };
    }
  };

  const handleExportSinglePdf = (r: Report) => {
    const qrUrl = r.qrToken && !r.qrTokenRevoked ? Api.getReportQrUrl(r) : '';
    const signsHtml = (r.signs || [])
      .map(
        (s, idx) => `<div style="margin-top:12px;">
          <div style="font-weight:700;font-size:14px;">Sign ${idx + 1}: ${esc(s.type)}</div>
          ${(s.conds || [])
            .map(
              (c) =>
                `<div style="font-size:13px;margin-left:12px;">• ${esc(getRuleLabel(c))} ${esc(c.arrow || '')} | ${esc(c.day)} | ${esc(c.time)}</div>`
            )
            .join('')}
        </div>`
      )
      .join('');
    const html = `<!DOCTYPE html><html><head><title>${esc(r.code || r.ref)}</title><style>@page{size:A4;margin:14mm;}body{font-family:Arial,sans-serif;color:#141413;margin:0;padding:16px;}</style></head><body>
      <div style="background:#D97757;color:#fff;padding:14px 18px;font-size:20px;font-weight:bold;border-radius:8px;">i-Sign — Sign Report</div>
      <h2 style="margin:16px 0 4px;">${esc(r.code || r.signCode || r.ref)}</h2>
      <div style="color:#555;font-size:13px;margin-bottom:14px;">Reference: ${esc(r.ref)}${qrUrl ? ` · Public QR URL: ${esc(qrUrl)}` : ''}</div>
      <div style="font-size:13px;line-height:1.7;border-top:1px solid #ddd;padding-top:10px;">
        <div><b>Date:</b> ${esc((r.submitted || r.created || '').slice(0, 10))}</div>
        <div><b>Client:</b> ${esc(r.client)}</div>
        <div><b>Location:</b> ${esc(r.street)}, ${esc(r.suburb)} ${r.address ? `(${esc(r.address)})` : ''}</div>
        <div><b>Between:</b> ${esc(r.from || '-')} and ${esc(r.to || '-')}</div>
        <div><b>Side:</b> ${esc(r.side || '-')}</div>
        ${r.areaCode ? `<div><b>Payment Area No:</b> ${esc(r.areaCode)}</div>` : ''}
        ${r.gps ? `<div><b>GPS:</b> ${esc(r.gps)}</div>` : ''}
        ${r.notes ? `<div><b>Notes:</b> ${esc(r.notes)}</div>` : ''}
      </div>
      ${signsHtml}
    </body></html>`;
    openPrintPdfHtml(html, `i-Sign-${r.code || r.ref}.pdf`);
  };

  const handleExportListPdf = () => {
    const rows = filteredReports
      .map(
        (r) => `<div style="border-bottom:1px solid #ddd;padding:10px 0;font-size:13px;">
          <div style="font-weight:700;">${esc(r.ref)} | ${esc(r.code || r.signCode)} | ${esc((r.submitted || r.created || '').slice(0, 10))}</div>
          <div style="color:#444;">${esc(r.client)} — ${esc(r.street)}, ${esc(r.suburb)} (${esc(r.side || '—')})${r.areaCode ? ` · Payment Area ${esc(r.areaCode)}` : ''}</div>
          ${(r.signs || [])
            .flatMap((s) =>
              (s.conds || []).map(
                (c) => `<div>• ${esc(s.type)}: ${esc(getRuleLabel(c))} ${esc(c.arrow || '')} | ${esc(c.day)} | ${esc(c.time)}</div>`
              )
            )
            .join('')}
        </div>`
      )
      .join('');
    const html = `<!DOCTYPE html><html><head><title>i-Sign Reports PDF</title><style>@page{size:A4;margin:14mm;}body{font-family:Arial,sans-serif;color:#141413;margin:0;padding:16px;}</style></head><body>
      <div style="background:#D97757;color:#fff;padding:14px 18px;font-size:20px;font-weight:bold;border-radius:8px;">i-Sign — Reports Summary (${filteredReports.length})</div>
      ${rows || '<p>No reports match current filters.</p>'}
    </body></html>`;
    openPrintPdfHtml(html, `i-Sign-reports-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleExportCsv = async () => {
    const url = Api.getExportCsvUrl({
      fromDate,
      toDate,
      suburb,
      condition,
      search
    });
    const filename = `i-Sign-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    try {
      const token =
        localStorage.getItem('signly_admin_token') ||
        localStorage.getItem('isign_token') ||
        localStorage.getItem('esign_token');
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error('Failed to export CSV');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      triggerFileOpen(blobUrl, filename);
      setCsvNotification({ filename, url: blobUrl });
    } catch {
      window.open(url, '_blank');
    }
  };

  const openReportModal = (r: Report, openQr = false) => {
    setSelectedReport(r);
    setShowModalQr(openQr);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {csvNotification && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'rgba(0, 105, 62, 0.1)',
            border: '1px solid var(--green)',
            color: 'var(--ink)',
            fontSize: '13px',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <span>
            <b>Ready:</b> {csvNotification.filename}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <a
              href={csvNotification.url}
              download={csvNotification.filename}
              className="btn btn-sm"
              style={{ textDecoration: 'none' }}
            >
              Open / Save File
            </a>
            <button
              onClick={() => setCsvNotification(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mute)', fontWeight: 700 }}
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleApplyFilter} className="card" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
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
                {areasList.map((a) => (
                  <option key={a._id || a.code} value={a.code}>
                    {a.code} {a.name ? `– ${a.name}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--mute)', marginBottom: '4px' }}>
              Search Ref / Street
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. Ryrie or 261122"
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
          <button type="button" onClick={handleClearFilters} className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
            <RotateCcw size={14} />
            <span>Clear filters</span>
          </button>
          <button type="submit" className="btn btn-sm" style={{ gap: '6px' }}>
            <Search size={14} />
            <span>Filter</span>
          </button>
        </div>
      </form>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <span style={{ fontSize: '15px', fontWeight: 700 }}>
          Report results – {filteredReports.length} of {reports.length}
        </span>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={handleExportListPdf} className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
            <FileText size={14} />
            <span>Download PDF</span>
          </button>
          <button type="button" onClick={handleExportCsv} className="btn btn-sm" style={{ gap: '6px' }}>
            <Download size={14} />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--mute)' }}>
          Loading reports...
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--mute)' }}>
          No reports found matching criteria.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 360px), 1fr))',
            gap: '16px'
          }}
        >
          {filteredReports.map((r) => {
            const conds = (r.signs || []).flatMap((s) => s.conds || []);
            const photos = r.photos || [];
            return (
              <div
                key={r.ref}
                className="card"
                style={{
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontWeight: 700, fontSize: '15px', fontFamily: 'monospace', color: 'var(--ink)' }}>
                      {r.signCode || r.code || r.ref}
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--mute)', whiteSpace: 'nowrap' }}>
                      {(r.submitted || r.created || '').slice(0, 10)}
                    </span>
                  </div>

                  <div style={{ fontSize: '12px', color: 'var(--mute)' }}>
                    {r.officer?.name || '–'} {r.officer?.no ? `#${r.officer.no}` : ''} · {r.client}
                  </div>

                  <div style={{ fontSize: '13px', color: 'var(--ink)' }}>
                    {r.street}, {r.suburb} ({r.side || '–'})
                    {r.areaCode ? ` · Payment Area ${r.areaCode}` : ''}
                  </div>

                  {r.gps && (
                    <div>
                      <a
                        href={r.gps.startsWith('http') ? r.gps : `https://www.google.com/maps?q=${encodeURIComponent(r.gps)}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '12px',
                          color: 'var(--clay)',
                          textDecoration: 'none',
                          fontWeight: 500
                        }}
                      >
                        <MapPin size={13} />
                        <span>Open in Maps</span>
                      </a>
                    </div>
                  )}

                  {conds.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                      {conds.map((c, idx) => (
                        <span
                          key={idx}
                          style={{
                            fontSize: '11px',
                            padding: '3px 8px',
                            borderRadius: '999px',
                            backgroundColor: 'var(--card-subtle)',
                            border: '1px solid var(--line)',
                            color: 'var(--ink)'
                          }}
                        >
                          {getRuleLabel(c)} {c.arrow || ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {photos.length > 0 && (
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                      {photos.map((photoUrl, pIdx) => {
                        const fullSrc = getPhotoSrc(photoUrl);
                        return (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => setPreviewPhoto(fullSrc)}
                            aria-label={`View photo ${pIdx + 1}`}
                            style={{
                              padding: 0,
                              borderRadius: '8px',
                              overflow: 'hidden',
                              border: '1px solid var(--line)',
                              background: 'none',
                              cursor: 'pointer'
                            }}
                          >
                            <img
                              src={fullSrc}
                              alt={`Sign Photo ${pIdx + 1}`}
                              style={{ width: '56px', height: '56px', objectFit: 'cover', display: 'block' }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', paddingTop: '6px', borderTop: '1px solid var(--line)' }}>
                  <button
                    type="button"
                    onClick={() => openReportModal(r, true)}
                    className="btn btn-sm"
                    style={{ gap: '4px', padding: '5px 9px', fontSize: '12px', whiteSpace: 'nowrap' }}
                  >
                    <QrCode size={12} />
                    <span>QR / PDF</span>
                  </button>
                  {r.qrToken && !r.qrTokenRevoked ? (
                    <>
                      <a
                        href={Api.getReportQrUrl(r)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '4px', padding: '5px 9px', fontSize: '12px', whiteSpace: 'nowrap', textDecoration: 'none' }}
                      >
                        <ExternalLink size={12} />
                        <span>Open QR Page</span>
                      </a>
                      <button
                        type="button"
                        disabled={qrBusyRef === r.ref}
                        onClick={async () => {
                          setQrBusyRef(r.ref);
                          try {
                            const res = await Api.revokeReportQr(r.ref, true);
                            if (res.success) {
                              setReports((prev) => prev.map((x) => (x.ref === r.ref ? { ...x, qrTokenRevoked: true } : x)));
                              setQrAlert({ title: 'QR Revoked', message: `Public QR access revoked for ${r.ref}.` });
                            } else {
                              setQrAlert({ title: 'Error', message: res.message || 'Could not revoke QR.' });
                            }
                          } catch (err: any) {
                            setQrAlert({ title: 'Error', message: err?.message || 'Could not revoke QR.' });
                          } finally {
                            setQrBusyRef(null);
                          }
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '4px', padding: '5px 9px', fontSize: '12px', whiteSpace: 'nowrap', color: 'var(--clay-hover)' }}
                      >
                        <ShieldOff size={12} />
                        <span>Revoke QR</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={qrBusyRef === r.ref}
                      onClick={async () => {
                        setQrBusyRef(r.ref);
                        try {
                          const res = await Api.revokeReportQr(r.ref, false);
                          if (res.success && res.data) {
                            setReports((prev) =>
                              prev.map((x) =>
                                x.ref === r.ref ? { ...x, qrToken: res.data.qrToken, qrTokenRevoked: false } : x
                              )
                            );
                            setQrAlert({ title: 'QR Active', message: `Public QR access active for ${r.ref}.` });
                          } else {
                            setQrAlert({ title: 'Error', message: res.message || 'Could not generate QR.' });
                          }
                        } catch (err: any) {
                          setQrAlert({ title: 'Error', message: err?.message || 'Could not generate QR.' });
                        } finally {
                          setQrBusyRef(null);
                        }
                      }}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: '4px', padding: '5px 9px', fontSize: '12px', whiteSpace: 'nowrap' }}
                    >
                      <RefreshCw size={12} />
                      <span>{r.qrTokenRevoked ? 'Re-issue QR' : 'Generate QR'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Sign Report ${selectedReport.ref}`}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'var(--bg)',
            zIndex: 100,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
          {/* Full-screen Top Bar (matching Mobile PdfViewerModal 100%) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              padding: '10px 14px',
              borderBottom: '1px solid var(--line)',
              backgroundColor: 'var(--bg)',
              flexShrink: 0
            }}
          >
            <CloseButton variant="inline" onClick={() => setSelectedReport(null)} style={{ flexShrink: 0 }} />
            <h3
              style={{
                fontSize: '16px',
                margin: 0,
                fontFamily: 'var(--font-serif)',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              Sign Report
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => handleExportSinglePdf(selectedReport)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'none',
                  border: 'none',
                  padding: '6px 2px',
                  color: 'var(--clay)',
                  fontSize: '13px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                <FileText size={15} />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const shareUrl =
                    selectedReport.qrToken && !selectedReport.qrTokenRevoked
                      ? Api.getReportQrUrl(selectedReport)
                      : window.location.href;
                  if (navigator.share) {
                    try {
                      await navigator.share({
                        title: `i-Sign Report ${selectedReport.signCode || selectedReport.ref}`,
                        url: shareUrl
                      });
                      return;
                    } catch {}
                  }
                  navigator.clipboard?.writeText(shareUrl);
                  setCopiedRef(selectedReport.ref);
                  setTimeout(() => setCopiedRef(null), 2000);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '6px 2px',
                  color: 'var(--ink)',
                  fontSize: '13px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                {copiedRef === selectedReport.ref ? 'Copied!' : 'Share'}
              </button>
            </div>
          </div>

          {/* Scrollable Sheet Content (matching Mobile PdfViewerModal sheet) */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '14px' }}>
            <div
              className="card"
              style={{
                maxWidth: '640px',
                margin: '0 auto',
                padding: 0,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <div
                style={{
                  backgroundColor: 'var(--clay)',
                  color: '#FFFFFF',
                  padding: '14px 18px',
                  fontFamily: 'var(--font-serif)',
                  fontSize: '18px',
                  fontWeight: 600
                }}
              >
                i-Sign - sign report
              </div>

              <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', textAlign: 'center' }}>
                  <div style={{ fontWeight: 700, fontSize: '20px', color: 'var(--ink)' }}>
                    {selectedReport.signCode || selectedReport.code || selectedReport.ref}
                  </div>

                  {selectedReport.qrToken && !selectedReport.qrTokenRevoked ? (
                    <QRCodeView value={Api.getReportQrUrl(selectedReport)} size={180} />
                  ) : (
                    <div
                      style={{
                        padding: '14px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px dashed var(--line)',
                        color: 'var(--mute)',
                        fontSize: '13px'
                      }}
                    >
                      {selectedReport.qrTokenRevoked ? 'QR access is currently revoked.' : 'QR token not generated yet.'}
                    </div>
                  )}

                  <div style={{ fontSize: '12px', color: 'var(--mute)' }}>{selectedReport.ref}</div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--line)',
                    paddingTop: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    fontSize: '13px',
                    lineHeight: 1.5
                  }}
                >
                  <div>
                    <b>Date:</b> {(selectedReport.submitted || selectedReport.created || '').slice(0, 10)}
                  </div>
                  <div>
                    <b>Client:</b> {selectedReport.client}
                  </div>
                  <div>
                    <b>Location:</b> {selectedReport.street}, {selectedReport.suburb}
                    {selectedReport.address ? ` (${selectedReport.address})` : ''}
                  </div>
                  {selectedReport.gps && (
                    <div style={{ wordBreak: 'break-all' }}>
                      <b>GPS:</b>{' '}
                      {selectedReport.gps.startsWith('http')
                        ? selectedReport.gps
                        : `https://www.google.com/maps?q=${selectedReport.gps}`}
                    </div>
                  )}
                  {(selectedReport.from || selectedReport.to) && (
                    <div>
                      <b>Between:</b> {selectedReport.from || '–'} and {selectedReport.to || '–'}
                    </div>
                  )}
                  <div>
                    <b>Side of street:</b> {selectedReport.side || '–'}
                  </div>
                  {selectedReport.areaCode && (
                    <div>
                      <b>Payment Area No:</b> {selectedReport.areaCode}
                    </div>
                  )}
                  {selectedReport.notes && (
                    <div>
                      <b>Notes:</b> {selectedReport.notes}
                    </div>
                  )}
                  <div>
                    <b>Photos:</b> {(selectedReport.photos || []).length} attached in app
                  </div>

                  {selectedReport.photos && selectedReport.photos.length > 0 && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                      {selectedReport.photos.map((photoUrl, pIdx) => {
                        const fullSrc = getPhotoSrc(photoUrl);
                        return (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => setPreviewPhoto(fullSrc)}
                            style={{
                              display: 'block',
                              padding: 0,
                              background: 'none',
                              borderRadius: '8px',
                              overflow: 'hidden',
                              border: '1px solid var(--line)',
                              cursor: 'pointer'
                            }}
                            aria-label={`View photo ${pIdx + 1}`}
                          >
                            <img
                              src={fullSrc}
                              alt={`Sign Photo ${pIdx + 1}`}
                              style={{ width: '74px', height: '74px', objectFit: 'cover', display: 'block' }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--line)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {selectedReport.signs.map((s, idx) => (
                    <div key={idx} style={{ fontSize: '13px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '4px' }}>
                        Sign {idx + 1}: {s.type}
                      </div>
                      {s.conds.map((c, cIdx) => (
                        <div key={cIdx} style={{ color: 'var(--mute)', fontSize: '12px', marginLeft: '6px' }}>
                          • {getRuleLabel(c)} {c.arrow || ''} | {getDayText(c)} | {getTimeText(c)}
                        </div>
                      ))}
                      {s.conds.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                          {s.conds.map((c, cIdx) => (
                            <SignPlate key={cIdx} condition={c} scale={0.78} />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div style={{ borderTop: '1px solid var(--line)', paddingTop: '12px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {selectedReport.qrToken && !selectedReport.qrTokenRevoked ? (
                    <>
                      <a
                        href={Api.getReportQrUrl(selectedReport)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '5px', textDecoration: 'none' }}
                      >
                        <ExternalLink size={13} />
                        <span>Open Public Report</span>
                      </a>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '5px' }}
                        onClick={() => {
                          navigator.clipboard?.writeText(Api.getReportQrUrl(selectedReport));
                          setCopiedRef(selectedReport.ref);
                          setTimeout(() => setCopiedRef(null), 2000);
                        }}
                      >
                        <Copy size={13} />
                        <span>{copiedRef === selectedReport.ref ? 'Copied!' : 'Copy QR Link'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={qrBusyRef === selectedReport.ref}
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '5px', color: 'var(--red)' }}
                        onClick={async () => {
                          setQrBusyRef(selectedReport.ref);
                          try {
                            const res = await Api.revokeReportQr(selectedReport.ref, true);
                            if (res.success) {
                              setShowModalQr(false);
                              setSelectedReport((prev) => (prev ? { ...prev, qrTokenRevoked: true } : prev));
                              setReports((prev) =>
                                prev.map((x) => (x.ref === selectedReport.ref ? { ...x, qrTokenRevoked: true } : x))
                              );
                              setQrAlert({ title: 'QR Revoked', message: `Public QR access revoked for ${selectedReport.ref}.` });
                            } else {
                              setQrAlert({ title: 'Error', message: res.message || 'Could not revoke QR.' });
                            }
                          } catch (err: any) {
                            setQrAlert({ title: 'Error', message: err?.message || 'Could not revoke QR.' });
                          } finally {
                            setQrBusyRef(null);
                          }
                        }}
                      >
                        <ShieldOff size={13} />
                        <span>Revoke QR</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={qrBusyRef === selectedReport.ref}
                      className="btn btn-sm"
                      style={{ gap: '5px' }}
                      onClick={async () => {
                        setQrBusyRef(selectedReport.ref);
                        try {
                          const res = await Api.revokeReportQr(selectedReport.ref, false);
                          if (res.success && res.data) {
                            setShowModalQr(true);
                            setSelectedReport((prev) =>
                              prev ? { ...prev, qrToken: res.data.qrToken, qrTokenRevoked: false } : prev
                            );
                            setReports((prev) =>
                              prev.map((x) =>
                                x.ref === selectedReport.ref
                                  ? { ...x, qrToken: res.data.qrToken, qrTokenRevoked: false }
                                  : x
                              )
                            );
                            setQrAlert({ title: 'QR Active', message: `Public QR access active for ${selectedReport.ref}.` });
                          } else {
                            setQrAlert({ title: 'Error', message: res.message || 'Could not generate QR.' });
                          }
                        } catch (err: any) {
                          setQrAlert({ title: 'Error', message: err?.message || 'Could not generate QR.' });
                        } finally {
                          setQrBusyRef(null);
                        }
                      }}
                    >
                      <RefreshCw size={13} />
                      <span>{selectedReport.qrTokenRevoked ? 'Re-issue QR Token' : 'Generate QR Token'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ImageViewerModal src={previewPhoto} onClose={() => setPreviewPhoto(null)} />

      {qrAlert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={qrAlert.title}
          onClick={() => setQrAlert(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 200,
            padding: '20px'
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '340px',
              padding: '22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}
          >
            <div style={{ fontSize: '18px', fontWeight: 600, color: 'var(--ink)' }}>{qrAlert.title}</div>
            <div style={{ fontSize: '14px', color: 'var(--mute)', lineHeight: 1.45 }}>{qrAlert.message}</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => setQrAlert(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '6px 12px',
                  color: 'var(--green)',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
