const escHtml = (val) =>
  String(val ?? '').replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch)
  );

const BRAND_LOGO_SVG = `<svg width="40" height="40" viewBox="0 0 1254 1254" aria-label="i-Sign" style="border-radius:10px;flex-shrink:0;">
  <rect width="1254" height="1254" rx="236" fill="#D97757"/>
  <g fill="#F5F4ED">
    <ellipse cx="626" cy="506.5" rx="346" ry="337.5"/>
    <path d="M577 820H676V1035C676 1062 654 1084 626.5 1084S577 1062 577 1035Z"/>
  </g>
  <path fill="#C15F3C" d="M630 284C735 284 802 332 816 365C819 372 820 378 820 385C820 409 800 428 775 428C759 428 746 421 737 410C716 383 680 365 630 365C572 365 529 388 529 420C529 447 555 457 600 464L694 480C783 496 834 529 834 598C834 677 747 739 632 739C537 739 466 700 438 650C432 640 429 632 429 623C429 599 449 579 473 579C492 579 508 589 516 605C533 638 576 660 632 660C692 660 736 635 736 605C736 580 713 570 668 563L575 547C486 531 432 494 432 426C432 346 516 284 630 284Z"/>
</svg>`;

const getRuleText = (c) => {
  if (!c) return '';
  if (c.rule === 'Custom') return c.custom || 'Custom';
  if (c.rule === 'Speed Limit') return `Speed Limit ${c.speed || '60'}`;
  return c.rule || '';
};

const getDayText = (c) => {
  if (!c) return '';
  if (c.day === 'Select days') {
    return Array.isArray(c.days) && c.days.length > 0 ? c.days.join(', ') : 'Select days';
  }
  if (c.day === 'Custom') return c.dayText || 'Custom';
  return c.day || '';
};

const getTimeText = (c) => {
  if (!c) return '';
  if (c.time === 'Custom') {
    return c.start && c.end ? `${c.start}–${c.end}` : 'Custom';
  }
  if (c.time === 'Custom text') return c.timeText || '';
  return c.time || '';
};

function renderArrowSvg(arrow, col) {
  if (!arrow || arrow === 'no') return '';
  const y = 158;
  const head = (x, s) => `<path d="M${x} ${y}L${x - s * 15} ${y - 11}L${x - s * 15} ${y + 11}Z" fill="${col}"/>`;
  const one = (x1, x2) => {
    const s = x2 > x1 ? 1 : -1;
    return `<line x1="${x1}" y1="${y}" x2="${x2 - s * 13}" y2="${y}" stroke="${col}" stroke-width="6"/>${head(x2, s)}`;
  };
  if (arrow === '←') return one(81, 39);
  if (arrow === '→') return one(39, 81);
  if (arrow === '→ ←') return one(12, 54) + one(108, 66);
  if (arrow === '← →' || arrow === '↔') {
    return `<line x1="33" y1="${y}" x2="87" y2="${y}" stroke="${col}" stroke-width="6"/>${head(18, -1)}${head(102, 1)}`;
  }
  return `<text x="60" y="168" font-size="24" text-anchor="middle" font-weight="bold" font-family="Arial,Helvetica,sans-serif" fill="${col}">${escHtml(arrow)}</text>`;
}

function renderSignPlateSvg(cond) {
  const r = getRuleText(cond);
  if (!r) return '';
  const col = /No Stopping|No Parking|Loading|Bus|Taxi|Speed|Give Way|Permit/.test(r)
    ? '#C8102E'
    : /Disabled/.test(r)
    ? '#0057B8'
    : '#00693E';
  const trimmed = r.trim();
  const isMeter = /\bMeter$/i.test(trimmed);
  const isTicketSuffix = /\bTicket$/i.test(trimmed) && !/^Ticket$/i.test(trimmed);
  const sub = isMeter ? 'METER' : isTicketSuffix ? 'TICKET' : '';
  const base = trimmed.replace(/\s+(Meter|Ticket)$/i, '').trim();
  const words = base.split(/\s+/);
  const T = (y, size, text) =>
    `<text x="60" y="${y}" font-size="${size}" text-anchor="middle" font-weight="bold" font-family="Arial,Helvetica,sans-serif" fill="${col}">${escHtml(text)}</text>`;

  const wrapWords = (text, maxLen) => {
    const lines = [];
    let cur = '';
    text.split(' ').forEach((w) => {
      if ((cur + ' ' + w).trim().length > maxLen && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = (cur + ' ' + w).trim();
      }
    });
    if (cur) lines.push(cur);
    return lines;
  };

  let body = '';
  const isNoStop = r === 'No Stopping';
  if (/Disabled/.test(r)) {
    body = `<g transform="translate(38,10)">
      <rect width="44" height="44" rx="5" fill="#0057B8"/>
      <g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="17" cy="8" r="3.4" fill="#fff" stroke="none"/>
        <path d="M17 14V25H28L32 35H37"/>
        <path d="M17 19H26"/>
        <path d="M24.1 20.9A10 10 0 1 0 25.2 33.7"/>
      </g>
    </g>${T(70, 11, 'DISABLED')}${T(84, 11, 'PARKING')}`;
  } else if (r === 'No Parking' || isNoStop) {
    body = `<circle cx="60" cy="49" r="30" fill="#fff" stroke="#C8102E" stroke-width="6"/>
      <text x="60" y="63" font-size="40" text-anchor="middle" font-weight="bold" font-family="Arial,Helvetica,sans-serif" fill="#000">${isNoStop ? 'S' : 'P'}</text>
      <line x1="81" y1="28" x2="39" y2="70" stroke="#C8102E" stroke-width="5"/>`;
  } else if (words.length === 1) {
    const fs = base.length > 8 ? 16 : base.length > 4 ? 24 : 38;
    body = T(58, fs, base.toUpperCase());
  } else {
    const lines = wrapWords(base.toUpperCase(), 9).slice(0, 5);
    const fs = lines.length > 3 ? 13 : lines.length > 2 ? 15 : 20;
    body = lines.map((line, i) => T(30 + i * (fs + 4), fs, line)).join('');
  }

  const d = getDayText(cond).toUpperCase();
  const t = getTimeText(cond).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="104" height="156" viewBox="0 0 120 180">
    <rect x="3" y="3" width="114" height="174" rx="8" fill="#fff" stroke="${col}" stroke-width="5"/>
    ${body}
    ${sub ? T(82, 14, sub) : ''}
    <line x1="16" x2="104" y1="92" y2="92" stroke="${col}" stroke-width="2"/>
    ${t ? T(112, t.length > 11 ? 11 : 13, t) : ''}
    ${d ? T(130, d.length > 14 ? 9 : 12, d) : ''}
    ${renderArrowSvg(cond.arrow, col)}
  </svg>`;
}

function buildMapsUrl(report) {
  if (report.gps && /^https?:\/\//i.test(report.gps)) return report.gps;
  if (report.gpsCoords && report.gpsCoords.lat != null && report.gpsCoords.lng != null) {
    return `https://www.google.com/maps?q=${report.gpsCoords.lat},${report.gpsCoords.lng}`;
  }
  if (report.gps && /-?\d+\.\d+/.test(report.gps)) {
    return `https://www.google.com/maps?q=${encodeURIComponent(report.gps)}`;
  }
  const q = [report.address, report.street, report.suburb, report.client].filter(Boolean).join(', ');
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : '';
}

function formatDate(d) {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d).slice(0, 10);
  return dt.toLocaleDateString('en-AU', { year: 'numeric', month: 'short', day: '2-digit' });
}

function renderPublicErrorPage({ statusCode = 404, title = 'Report Unavailable', message = 'This QR code is invalid or expired.' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>i-Sign — ${escHtml(title)}</title>
  <style>
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; background:#FAF9F5; color:#141413; display:flex; min-height:100vh; align-items:center; justify-content:center; padding:20px; }
    .card { max-width:440px; width:100%; background:#fff; border:1px solid #E8E6DC; border-radius:20px; padding:32px 24px; text-align:center; box-shadow:0 8px 30px rgba(20,20,19,0.06); }
    .brand { display:inline-flex; align-items:center; gap:10px; margin-bottom:20px; }
    .brand-name { font-family:Georgia,serif; font-size:24px; font-weight:700; }
    .clay { color:#D97757; }
    .badge { display:inline-block; background:#FCEEE9; color:#B54321; font-weight:700; font-size:12px; padding:4px 12px; border-radius:999px; margin-bottom:12px; }
    h1 { font-family:Georgia,serif; font-size:22px; margin:0 0 10px; }
    p { color:#6F6D66; font-size:15px; line-height:1.5; margin:0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">${BRAND_LOGO_SVG}<span class="brand-name">i-<span class="clay">Sign</span></span></div>
    <div><span class="badge">HTTP ${escHtml(statusCode)}</span></div>
    <h1>${escHtml(title)}</h1>
    <p>${escHtml(message)}</p>
  </div>
</body>
</html>`;
}

function renderPublicReportPage(report, photoUrls = []) {
  const mapsUrl = buildMapsUrl(report);
  const submittedStr = formatDate(report.submitted || report.created);
  const updatedStr = report.updated ? formatDate(report.updated) : null;
  const gpsDisplay = report.gps || (report.gpsCoords?.lat != null ? `${report.gpsCoords.lat}, ${report.gpsCoords.lng}` : '');

  const signsHtml = (report.signs || []).length
    ? report.signs
        .map((sign, sIdx) => {
          const condsHtml = (sign.conds || [])
            .map((c, cIdx) => {
              const rule = getRuleText(c);
              const day = getDayText(c);
              const time = getTimeText(c);
              return `<div class="cond-row">
                <div class="cond-meta">
                  <div class="cond-title">Condition ${cIdx + 1}: <strong>${escHtml(rule || '—')}</strong></div>
                  <div class="chips">
                    ${c.rule === 'Speed Limit' && c.speed ? `<span class="chip">Speed: ${escHtml(c.speed)} km/h</span>` : ''}
                    ${c.arrow && c.arrow !== 'no' ? `<span class="chip">Arrow: ${escHtml(c.arrow)}</span>` : ''}
                    ${day ? `<span class="chip">Days: ${escHtml(day)}</span>` : ''}
                    ${time ? `<span class="chip">Time: ${escHtml(time)}</span>` : ''}
                    ${c.custom ? `<span class="chip">Custom: ${escHtml(c.custom)}</span>` : ''}
                    ${c.dayText ? `<span class="chip">Custom days: ${escHtml(c.dayText)}</span>` : ''}
                    ${c.timeText ? `<span class="chip">Custom time: ${escHtml(c.timeText)}</span>` : ''}
                  </div>
                </div>
                <div class="plate-wrap">${renderSignPlateSvg(c)}</div>
              </div>`;
            })
            .join('');

          return `<div class="sign-card">
            <div class="sign-head">Sign ${sIdx + 1}${sign.type ? ` — ${escHtml(sign.type)}` : ''}</div>
            ${condsHtml}
          </div>`;
        })
        .join('')
    : '<p class="muted">No signs recorded on this report.</p>';

  const photosHtml = photoUrls.length
    ? `<div class="gallery">${photoUrls
        .map(
          (url, i) => `<button type="button" class="photo-thumb" data-src="${escHtml(url)}" aria-label="View photo ${i + 1}">
            <img src="${escHtml(url)}" alt="Sign photo ${i + 1}" loading="lazy" />
          </button>`
        )
        .join('')}</div>`
    : '<p class="muted">No photos attached to this report.</p>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>i-Sign Report ${escHtml(report.code || report.ref)}</title>
  <style>
    :root { --bg:#FAF9F5; --card:#FFFFFF; --ink:#141413; --mute:#6F6D66; --line:#E8E6DC; --clay:#D97757; --clay-dark:#C15F3C; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; background:var(--bg); color:var(--ink); line-height:1.5; }
    .topbar { position:sticky; top:0; z-index:20; background:rgba(250,249,245,0.95); backdrop-filter:blur(8px); border-bottom:1px solid var(--line); }
    .topbar-inner { max-width:920px; margin:0 auto; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .brand { display:flex; align-items:center; gap:10px; }
    .brand-title { font-family:Georgia,serif; font-size:22px; font-weight:400; color:var(--ink); }
    .brand-sub { font-size:12px; color:var(--mute); }
    .clay { color:var(--clay); }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; border:none; border-radius:12px; padding:10px 16px; font-size:14px; font-weight:600; cursor:pointer; text-decoration:none; }
    .btn-primary { background:var(--clay); color:#fff; }
    .btn-primary:hover { background:var(--clay-dark); }
    .btn-outline { background:var(--card); color:var(--ink); border:1px solid var(--line); }
    .container { max-width:920px; margin:0 auto; padding:20px 16px 48px; }
    .hero { background:var(--card); border:1px solid var(--line); border-radius:18px; padding:20px; margin-bottom:16px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
    .code { font-family:'Courier New',monospace; font-size:24px; font-weight:700; letter-spacing:0.5px; }
    .ref { font-size:13px; color:var(--mute); margin-top:2px; }
    .badge { display:inline-block; background:#EAF6EE; color:#00693E; font-size:12px; font-weight:700; padding:4px 10px; border-radius:999px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:16px; margin-bottom:16px; }
    .card { background:var(--card); border:1px solid var(--line); border-radius:18px; padding:18px; margin-bottom:16px; }
    .card h2 { font-family:Georgia,serif; font-size:18px; margin:0 0 12px; padding-bottom:8px; border-bottom:1px solid var(--line); }
    .kv { display:grid; grid-template-columns:130px 1fr; gap:6px 12px; font-size:14px; }
    .k { color:var(--mute); font-weight:500; }
    .v { color:var(--ink); font-weight:600; word-break:break-word; }
    .sign-card { border:1px solid var(--line); border-radius:14px; padding:14px; margin-bottom:12px; background:#FCFBF8; }
    .sign-head { font-weight:700; font-size:15px; margin-bottom:10px; }
    .cond-row { display:flex; align-items:center; justify-content:space-between; gap:14px; padding:10px 0; border-top:1px solid var(--line); }
    .cond-row:first-of-type { border-top:none; padding-top:0; }
    .cond-meta { flex:1; min-width:180px; }
    .cond-title { font-size:14px; margin-bottom:6px; }
    .chips { display:flex; flex-wrap:wrap; gap:6px; }
    .chip { font-size:12px; background:#fff; border:1px solid var(--line); border-radius:999px; padding:3px 10px; color:var(--ink); }
    .plate-wrap { flex-shrink:0; }
    .gallery { display:grid; grid-template-columns:repeat(auto-fill,minmax(140px,1fr)); gap:12px; }
    .photo-thumb { border:1px solid var(--line); border-radius:12px; overflow:hidden; padding:0; background:#F0EFE9; cursor:pointer; aspect-ratio:1/1; }
    .photo-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
    .muted { color:var(--mute); font-size:14px; margin:0; }
    .lightbox { position:fixed; inset:0; background:rgba(0,0,0,0.88); display:none; align-items:center; justify-content:center; padding:20px; z-index:100; }
    .lightbox.open { display:flex; }
    .lightbox img { max-width:100%; max-height:90vh; border-radius:12px; }
    .lightbox-close { position:absolute; top:20px; right:20px; background:rgba(255,255,255,0.94); color:#141413; border:none; border-radius:999px; padding:8px 16px; font-size:14px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 2px 10px rgba(0,0,0,0.25); }
    @media print {
      @page { size: A4; margin: 14mm; }
      body { background:#fff; }
      .topbar, .no-print, .lightbox { display:none !important; }
      .card, .hero { break-inside:avoid; box-shadow:none; border-color:#ccc; }
      .print-header { display:flex !important; align-items:center; gap:12px; background:#D97757; color:#fff; padding:12px 16px; border-radius:10px; margin-bottom:14px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    }
    .print-header { display:none; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        ${BRAND_LOGO_SVG}
        <div>
          <div class="brand-title">i-<span class="clay">Sign</span></div>
          <div class="brand-sub">Official Sign Report</div>
        </div>
      </div>
      <button type="button" id="pdfBtn" class="btn btn-primary no-print">Download Report PDF</button>
    </div>
  </header>

  <main class="container">
    <div class="print-header">
      <div>
        <div style="font-size:20px;font-weight:700;">i-Sign — Official Sign Report</div>
        <div style="font-size:12px;opacity:0.9;">Ref: ${escHtml(report.ref)} · Code: ${escHtml(report.code || report.signCode)}</div>
      </div>
    </div>

    <section class="hero">
      <div>
        <div class="code">${escHtml(report.code || report.signCode || report.ref)}</div>
        <div class="ref">Reference no.: <strong>${escHtml(report.ref)}</strong></div>
      </div>
      <span class="badge">Verified Report</span>
    </section>

    <div class="grid">
      <section class="card">
        <h2>Report Information</h2>
        <div class="kv">
          <div class="k">Reference no.</div><div class="v">${escHtml(report.ref)}</div>
          <div class="k">Report code</div><div class="v">${escHtml(report.code || report.signCode || '—')}</div>
          <div class="k">Submitted</div><div class="v">${escHtml(submittedStr)}</div>
          <div class="k">Last updated</div><div class="v">${escHtml(updatedStr || 'Not updated')}</div>
        </div>
      </section>

      <section class="card">
        <h2>Location Information</h2>
        <div class="kv">
          <div class="k">Client</div><div class="v">${escHtml(report.client || '—')}</div>
          <div class="k">Suburb</div><div class="v">${escHtml(report.suburb || '—')}</div>
          <div class="k">Street name</div><div class="v">${escHtml(report.street || '—')}</div>
          <div class="k">From street</div><div class="v">${escHtml(report.from || '—')}</div>
          <div class="k">To street</div><div class="v">${escHtml(report.to || '—')}</div>
          <div class="k">Side of street</div><div class="v">${escHtml(report.side || '—')}</div>
          ${report.address ? `<div class="k">Address</div><div class="v">${escHtml(report.address)}</div>` : ''}
          ${gpsDisplay ? `<div class="k">GPS</div><div class="v">${escHtml(gpsDisplay)}</div>` : ''}
        </div>
        ${mapsUrl ? `<div style="margin-top:14px;"><a class="btn btn-outline" href="${escHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer">View Location on Google Maps</a></div>` : ''}
      </section>
    </div>

    <section class="card">
      <h2>Sign Information</h2>
      ${signsHtml}
    </section>

    <section class="card">
      <h2>Attached Photos (${photoUrls.length})</h2>
      ${photosHtml}
    </section>

    <section class="card">
      <h2>Additional Information</h2>
      <div class="kv">
        <div class="k">Notes</div><div class="v">${escHtml(report.notes || 'No notes recorded.')}</div>
        <div class="k">Last updated</div><div class="v">${escHtml(updatedStr || submittedStr)}</div>
      </div>
    </section>
  </main>

  <div id="lightbox" class="lightbox" role="dialog" aria-modal="true" aria-label="Photo preview">
    <button type="button" id="lbClose" class="lightbox-close" aria-label="Close">✕ Close</button>
    <img id="lbImg" src="" alt="Full-size sign photo" />
  </div>

  <script>
    document.getElementById('pdfBtn').addEventListener('click', function () {
      window.print();
    });
    var lb = document.getElementById('lightbox');
    var lbImg = document.getElementById('lbImg');
    document.querySelectorAll('.photo-thumb').forEach(function (btn) {
      btn.addEventListener('click', function () {
        lbImg.src = btn.getAttribute('data-src');
        lb.classList.add('open');
      });
    });
    document.getElementById('lbClose').addEventListener('click', function () {
      lb.classList.remove('open');
    });
    lb.addEventListener('click', function (e) {
      if (e.target === lb) lb.classList.remove('open');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') lb.classList.remove('open');
    });
  </script>
</body>
</html>`;
}

module.exports = {
  renderPublicErrorPage,
  renderPublicReportPage,
  getRuleText,
  getDayText,
  getTimeText
};

