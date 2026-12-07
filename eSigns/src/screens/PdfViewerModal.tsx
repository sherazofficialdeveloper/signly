
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Share,
  Alert,
  Image,
  Linking,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import qrcode from 'qrcode-generator';
import { QRCodeView } from '../components/QRCodeView';
import { SignPlate, getRuleText, getDayText, getTimeText, parseSignPlateRule, renderArrowSvgString } from '../components/SignPlate';
import { CloseIcon, PdfIcon } from '../components/Icons';
import { CloseButton } from '../components/CloseButton';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { ThemeColors } from '../constants/theme';
import { SignReport, Condition } from '../types';
import { ApiService } from '../services/api';

interface PdfViewerModalProps {
  visible: boolean;
  theme: ThemeColors;
  report: SignReport | null;
  officerData?: {
    reports: SignReport[];
    filters: any;
  } | null;
  onClose: () => void;
  onReportUpdated?: (updated: SignReport) => void;
}

const escHtml = (s: any) =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c));

export function buildQrPayload(r: SignReport): string {
  return ApiService.getReportQrUrl(r);
}

function makeQrSvg(payload: string, size = 180): string {
  try {
    const qr = qrcode(0, 'L');
    qr.addData(payload);
    qr.make();
    const n = qr.getModuleCount();
    const cell = size / (n + 8);
    let rects = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          rects += `<rect x="${((c + 4) * cell).toFixed(2)}" y="${((r + 4) * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="#000"/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="#fff"/>${rects}</svg>`;
  } catch {
    return '';
  }
}

function makeSignPlateSvg(c: Condition, width = 76, height = 114): string {
  const r = getRuleText(c);
  if (!r) return '';
  const { col, sub, base } = parseSignPlateRule(r);
  const words = base.split(/\s+/);
  const T = (y: number, fs: number, text: string) =>
    `<text x="60" y="${y}" font-size="${fs}" text-anchor="middle" font-weight="bold" font-family="Arial,Helvetica,sans-serif" fill="${col}">${escHtml(text)}</text>`;

  const wrap = (text: string, maxLen: number) => {
    const out: string[] = [];
    let cur = '';
    text.split(' ').forEach(w => {
      if ((cur + ' ' + w).trim().length > maxLen && cur) {
        out.push(cur);
        cur = w;
      } else {
        cur = (cur + ' ' + w).trim();
      }
    });
    if (cur) out.push(cur);
    return out;
  };

  let body = '';
  const isNoStop = r === 'No Stopping';
  if (/Disabled/.test(r)) {
    body = `<g transform="translate(38,10)"><rect width="44" height="44" rx="5" fill="#0057B8"/><g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="17" cy="8" r="3.4" fill="#fff" stroke="none"/><path d="M17 14V25H28L32 35H37"/><path d="M17 19H26"/><path d="M24.1 20.9A10 10 0 1 0 25.2 33.7"/></g></g>` + T(70, 11, 'DISABLED') + T(84, 11, 'PARKING');
  } else if (r === 'No Parking' || isNoStop) {
    body = `<circle cx="60" cy="49" r="30" fill="#fff" stroke="#C8102E" stroke-width="6"/><text x="60" y="63" font-size="40" text-anchor="middle" font-weight="bold" font-family="Arial,Helvetica,sans-serif" fill="#000">${isNoStop ? 'S' : 'P'}</text><line x1="39" y1="28" x2="81" y2="70" stroke="#C8102E" stroke-width="5"/>`;
    body = `<circle cx="60" cy="49" r="30" fill="#fff" stroke="#C8102E" stroke-width="6"/><text x="60" y="63" font-size="40" text-anchor="middle" font-weight="bold" font-family="Arial,Helvetica,sans-serif" fill="#000">${isNoStop ? 'S' : 'P'}</text><line x1="81" y1="28" x2="39" y2="70" stroke="#C8102E" stroke-width="5"/>`;
  } else if (words.length === 1) {
    const fs = base.length > 8 ? 16 : base.length > 4 ? 24 : 38;
    body = T(58, fs, base.toUpperCase());
  } else {
    const lines = wrap(base.toUpperCase(), 9).slice(0, 5);
    const fs = lines.length > 3 ? 13 : lines.length > 2 ? 15 : 20;
    body = lines.map((line, i) => T(30 + i * (fs + 4), fs, line)).join('');
  }

  const d = getDayText(c).toUpperCase();
  const t = getTimeText(c).toUpperCase();
  const arrow = renderArrowSvgString(c.arrow, col, escHtml);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 120 180">
    <rect x="3" y="3" width="114" height="174" rx="8" fill="#fff" stroke="${col}" stroke-width="5"/>
    ${body}
    ${sub ? T(82, 14, sub) : ''}
    <line x1="16" x2="104" y1="92" y2="92" stroke="${col}" stroke-width="2"/>
    ${t ? T(112, t.length > 11 ? 11 : 13, t) : ''}
    ${d ? T(130, d.length > 14 ? 9 : 12, d) : ''}
    ${arrow}
  </svg>`;
}

export const PdfViewerModal: React.FC<PdfViewerModalProps> = ({
  visible,
  theme,
  report,
  officerData,
  onClose,
  onReportUpdated,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [qrBusy, setQrBusy] = useState(false);
  const [downloadedName, setDownloadedName] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<SignReport | null>(report);
  const [fullscreenPhoto, setFullscreenPhoto] = useState<string | null>(null);
  const autoDownloadedRef = useRef(false);

  useEffect(() => {
    setActiveReport(report);
    if (visible && report && report.ref) {
      ApiService.getReportByRef(report.ref).then(fetched => {
        if (fetched) {
          setActiveReport(prev =>
            prev && prev.ref === report.ref
              ? { ...prev, qrToken: fetched.qrToken ?? prev.qrToken, qrTokenRevoked: fetched.qrTokenRevoked }
              : prev
          );
        }
      });
    }
  }, [visible, report]);

  const isOfficerReport = Boolean(officerData);

  const handleSavePdf = async (silent = false) => {
    if (downloading) return;
    setDownloading(true);
    await new Promise<void>(resolve => setTimeout(() => resolve(), 50));
    try {
      const PdfModule = NativeModules.PdfModule;
      const DownloadModule = NativeModules.DownloadModule;
      if (
        Platform.OS !== 'android' ||
        ((!DownloadModule || typeof DownloadModule.savePdfWithNotification !== 'function') &&
          (!PdfModule || typeof PdfModule.printHtml !== 'function'))
      ) {
        if (!silent) await handleShare();
        return;
      }

      let html = '';
      let jobName = 'i-Sign-Report';

      if (isOfficerReport && officerData) {
        jobName = 'i-Sign-Officer-Reports';
        const rows = officerData.reports
          .map((r, rIdx) => {
            const rQrSvg = makeQrSvg(buildQrPayload(r), 96);
            const signBlocks = (r.signs || [])
              .map(
                (s, sIdx) => `<div style="margin-top:6px;">
                  <div style="font-weight:700;font-size:12px;">Sign ${sIdx + 1}: ${escHtml(s.type)}</div>
                  ${(s.conds || [])
                    .map(c => {
                      const parts = [
                        `${getRuleText(c)}${c.arrow ? ` ${c.arrow}` : ''}`,
                        getDayText(c),
                        getTimeText(c),
                      ].filter(Boolean);
                      return `<div style="font-size:12px;margin-left:10px;">• ${escHtml(parts.join(' | '))}</div>`;
                    })
                    .join('')}
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
                    ${(s.conds || []).map(c => makeSignPlateSvg(c, 56, 84)).join('')}
                  </div>
                </div>`
              )
              .join('');
            const photosBlock =
              (r.photos || []).length > 0
                ? `<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">
                    ${r.photos!.map(uri => `<img src="${escHtml(uri)}" style="width:84px;height:84px;object-fit:cover;border-radius:6px;border:1px solid #ddd;" />`).join('')}
                  </div>`
                : '';
            return `<div style="border:1px solid #ddd;border-radius:10px;padding:12px;margin-bottom:14px;page-break-inside:avoid;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
                <div style="flex:1;font-size:12px;line-height:1.55;">
                  <div style="font-weight:700;font-size:14px;margin-bottom:4px;">Report ${rIdx + 1}: ${escHtml(r.ref)} | ${escHtml(r.signCode || r.code)}</div>
                  <div><b>Date:</b> ${escHtml((r.submitted || r.created || '').slice(0, 10))}${r.updated ? ` (updated ${escHtml(r.updated.slice(0, 10))})` : ''}</div>
                  ${r.officer?.name ? `<div><b>Officer:</b> ${escHtml(r.officer.name)}${r.officer.no ? ` (#${escHtml(r.officer.no)})` : ''}</div>` : ''}
                  <div><b>Client:</b> ${escHtml(r.client)}</div>
                  <div><b>Location:</b> ${escHtml(r.street)}, ${escHtml(r.suburb)}${r.address ? ` (${escHtml(r.address)})` : ''}</div>
                  <div><b>Between:</b> ${escHtml(r.from || '-')} and ${escHtml(r.to || '-')} · <b>Side:</b> ${escHtml(r.side || '-')}</div>
                  ${r.gps ? `<div><b>GPS:</b> ${escHtml(r.gps)}</div>` : ''}
                  ${r.notes ? `<div><b>Notes:</b> ${escHtml(r.notes)}</div>` : ''}
                  ${signBlocks}
                </div>
                <div style="flex-shrink:0;">${rQrSvg}</div>
              </div>
              ${photosBlock}
            </div>`;
          })
          .join('');
        html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>@page{size:A4;margin:12mm;}*{box-sizing:border-box;}body{font-family:Arial,sans-serif;padding:16px;margin:0;color:#141413;width:100%;max-width:760px;overflow-wrap:anywhere;word-break:break-word;}</style></head><body>
          <div style="background:#D97757;color:#fff;padding:14px 18px;font-size:20px;font-weight:bold;border-radius:8px;margin-bottom:10px;">i-Sign - officer report list</div>
          <p style="font-size:12px;color:#555;margin-bottom:14px;">Filters: from ${escHtml(officerData.filters.fromDate || 'any')} to ${escHtml(officerData.filters.toDate || 'any')}, suburb ${escHtml(officerData.filters.suburb || 'all')}, condition ${escHtml(officerData.filters.condition || 'all')} | ${officerData.reports.length} reports</p>
          ${rows}
        </body></html>`;
      } else if (activeReport || report) {
        const targetReport = activeReport || report!;
        jobName = `i-Sign-${targetReport.signCode || targetReport.code || targetReport.ref}`;
        const qrSvg = makeQrSvg(buildQrPayload(targetReport), 170);
        const signBlocks = (targetReport.signs || [])
          .map(
            (s, idx) => `<div style="margin-top:12px;">
              <div style="font-weight:700;font-size:14px;">Sign ${idx + 1}: ${escHtml(s.type)}</div>
              ${(s.conds || [])
                .map(
                  c =>
                    `<div style="font-size:13px;margin-left:12px;">• ${escHtml(getRuleText(c))} ${escHtml(c.arrow || '')} | ${escHtml(getDayText(c))} | ${escHtml(getTimeText(c))}</div>`
                )
                .join('')}
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
                ${(s.conds || []).map(c => makeSignPlateSvg(c, 74, 111)).join('')}
              </div>
            </div>`
          )
          .join('');
        html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><style>@page{size:A4;margin:12mm;}*{box-sizing:border-box;}body{font-family:Arial,sans-serif;padding:16px;margin:0;color:#141413;width:100%;max-width:760px;overflow-wrap:anywhere;word-break:break-word;}</style></head><body>
          <div style="background:#D97757;color:#fff;padding:16px 20px;font-size:22px;font-weight:bold;">i-Sign - sign report</div>
          <div style="text-align:center;margin:20px 0;">
            <div style="font-size:28px;font-weight:700;">${escHtml(targetReport.signCode || targetReport.code)}</div>
            <div style="margin:12px auto;">${qrSvg}</div>
            <div style="font-size:14px;color:#555;">Ref: ${escHtml(targetReport.ref)}</div>
          </div>
          <div style="font-size:13px;line-height:1.6;border-top:1px solid #ddd;padding-top:12px;">
            <div><b>Date:</b> ${escHtml((targetReport.created || targetReport.submitted || '').slice(0, 10))}</div>
            <div><b>Client:</b> ${escHtml(targetReport.client)}</div>
            <div><b>Location:</b> ${escHtml(targetReport.street)}, ${escHtml(targetReport.suburb)} ${targetReport.address ? `(${escHtml(targetReport.address)})` : ''}</div>
            ${targetReport.gps ? `<div><b>GPS:</b> ${escHtml(targetReport.gps)}</div>` : ''}
            <div><b>Between:</b> ${escHtml(targetReport.from || '-')} and ${escHtml(targetReport.to || '-')}</div>
            <div><b>Side of street:</b> ${escHtml(targetReport.side)}</div>
            ${targetReport.notes ? `<div><b>Notes:</b> ${escHtml(targetReport.notes)}</div>` : ''}
          </div>
          ${signBlocks}
          ${(targetReport.photos || []).length > 0 ? `<div style="margin-top:16px;border-top:1px solid #ddd;padding-top:12px;">
            <div style="font-weight:700;font-size:14px;margin-bottom:8px;">Attached Photos (${targetReport.photos!.length})</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${targetReport.photos!.map(uri => `<img src="${escHtml(uri)}" style="width:120px;height:120px;object-fit:cover;border-radius:8px;border:1px solid #ddd;" />`).join('')}
            </div>
          </div>` : ''}
        </body></html>`;
      }

      if (html) {
        if (DownloadModule && typeof DownloadModule.savePdfWithNotification === 'function') {
          const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version) || 0;
          if (apiLevel >= 33 && PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS) {
            await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => {});
          }
          if (apiLevel > 0 && apiLevel < 29) {
            await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE).catch(() => {});
          }
          const saved = await DownloadModule.savePdfWithNotification(html, `${jobName}.pdf`);
          const fname = saved?.filename || `${jobName}.pdf`;
          setDownloadedName(fname);
          if (!silent) {
            Alert.alert(
              'PDF Downloaded',
              `Saved ${fname} to Downloads. Tap the notification to open it in File Manager.`
            );
          }
          return;
        }
        if (!silent && PdfModule && typeof PdfModule.printHtml === 'function') {
          await PdfModule.printHtml(html, jobName);
        }
      }
    } catch (err: any) {
      if (!silent) {
        Alert.alert('PDF Error', err?.message || 'Unable to generate PDF.');
      }
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    if (!visible) {
      setDownloadedName(null);
    }
  }, [visible]);

  if (!visible) return null;

  const handleShare = async () => {
    try {
      if (isOfficerReport && officerData) {
        const textSummary = `i-Sign Officer Record\nReports: ${officerData.reports.length}\nFilters: Suburb: ${officerData.filters.suburb}, Condition: ${officerData.filters.condition}\nGenerated: ${new Date().toLocaleString()}`;
        await Share.share({
          message: textSummary,
          title: 'i-Sign Officer Record',
        });
      } else if (report) {
        const textSummary = `i-Sign Sign Report Record\nRef: ${report.ref}\nSign Code: ${report.signCode || report.code}\nLocation: ${report.street}, ${report.suburb} (${report.side} side)\nClient: ${report.client}\n${report.gps ? `GPS: ${report.gps}\n` : ''}Date: ${new Date(report.submitted || report.created || '').toLocaleString()}`;
        await Share.share({
          message: textSummary,
          title: `i-Sign Record ${report.ref}`,
        });
      }
    } catch {
      Alert.alert('Share Failed', 'Unable to share document.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.bg }]} edges={['top', 'left', 'right', 'bottom']}>
        {/* Modal Top Bar */}
        <View style={[styles.topBar, { borderBottomColor: theme.line }]}>
          <CloseButton variant="inline" onPress={onClose} theme={theme} />
          <Text style={[styles.topTitle, { color: theme.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {isOfficerReport ? 'Officer PDF' : 'Sign Report'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => handleSavePdf(false)}
              disabled={downloading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 6 }}
            >
              <PdfIcon size={16} color={theme.clayDark} />
              <Text style={[styles.shareBtnText, { color: theme.clayDark }]}>
                {downloading ? 'Downloading…' : 'Download PDF'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleShare} style={styles.shareBtn}>
              <Text style={[styles.shareBtnText, { color: theme.ink }]}>Share</Text>
            </TouchableOpacity>
          </View>
        </View>

        {downloadedName && (
          <View style={{ backgroundColor: '#E8F5E9', paddingVertical: 8, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#C8E6C9' }}>
            <Text style={{ color: '#1B5E20', fontSize: 12, fontWeight: '600', textAlign: 'center' }}>
              Downloaded {downloadedName} — Tap notification to open in File Manager
            </Text>
          </View>
        )}

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Printable A4 Styled Document Sheet */}
          <View style={styles.sheet}>
            <View style={styles.pdfHeader}>
              <Text style={styles.pdfHeaderTitle}>
                {isOfficerReport
                  ? 'i-Sign - officer report list'
                  : 'i-Sign - sign report'}
              </Text>
            </View>

            {isOfficerReport && officerData ? (
              <View style={styles.pdfBody}>
                <Text style={styles.metaLine}>
                  <Text style={styles.bold}>Filters:</Text> from {officerData.filters.fromDate || 'any'} to{' '}
                  {officerData.filters.toDate || 'any'}, suburb {officerData.filters.suburb || 'all'}, condition{' '}
                  {officerData.filters.condition || 'all'} | {officerData.reports.length} reports
                </Text>
                <View style={styles.divider} />

                {officerData.reports.map(r => (
                  <View key={r.ref} style={styles.officerItem}>
                    <View style={styles.officerItemLeft}>
                      <Text style={styles.itemHeader}>
                        {r.ref}  |  {r.signCode || r.code}  |  {(r.created || r.submitted || '').slice(0, 10)}
                      </Text>
                      <Text style={styles.itemSub}>Client: {r.client}</Text>
                      <Text style={styles.itemSub}>
                        Location: {r.street}, {r.suburb} ({r.side}); between {r.from || '-'} / {r.to || '-'}
                      </Text>
                      {r.gps ? <Text style={styles.itemSub}>GPS: {r.gps}</Text> : null}
                      {(r.signs || []).flatMap(s =>
                        (s.conds || []).map((c, j) => (
                          <Text key={j} style={styles.itemCond}>
                            • {s.type}: {getRuleText(c)} {c.arrow ? `${c.arrow}` : ''} | {getDayText(c)} | {getTimeText(c)}
                          </Text>
                        ))
                      )}
                      {r.notes ? <Text style={styles.itemSub}>Notes: {r.notes}</Text> : null}
                    </View>
                    <View style={styles.officerItemQr}>
                      <QRCodeView
                        value={buildQrPayload(r)}
                        size={68}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : report ? (
              <View style={styles.pdfBody}>
                <Text style={styles.singleCode}>{report.signCode || report.code}</Text>

                {(activeReport || report).qrToken && !(activeReport || report).qrTokenRevoked ? (
                  <View style={styles.singleQrBox}>
                    <QRCodeView
                      value={buildQrPayload(activeReport || report)}
                      size={160}
                    />
                  </View>
                ) : (
                  <View
                    style={{
                      alignSelf: 'center',
                      paddingVertical: 14,
                      paddingHorizontal: 18,
                      marginBottom: 10,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderStyle: 'dashed',
                      borderColor: '#DCD8C9',
                    }}
                  >
                    <Text style={{ color: '#6B6A63', fontSize: 13, textAlign: 'center' }}>
                      {(activeReport || report).qrTokenRevoked
                        ? 'QR access is currently revoked.'
                        : 'QR token not generated yet.'}
                    </Text>
                  </View>
                )}
                <Text style={styles.singleRef}>{report.ref}</Text>

                <View style={styles.metaSection}>
                  <Text style={styles.metaLine}>
                    <Text style={styles.bold}>Date:</Text> {(report.created || report.submitted || '').slice(0, 10)}
                    {report.updated ? ` (updated ${report.updated.slice(0, 10)})` : ''}
                  </Text>
                  <Text style={styles.metaLine}>
                    <Text style={styles.bold}>Client:</Text> {report.client}
                  </Text>
                  <Text style={styles.metaLine}>
                    <Text style={styles.bold}>Location:</Text> {report.street}, {report.suburb}{' '}
                    {report.address ? `(${report.address})` : ''}
                  </Text>
                  {report.gps ? (
                    <Text style={styles.metaLine}>
                      <Text style={styles.bold}>GPS:</Text> {report.gps}
                    </Text>
                  ) : null}
                  <Text style={styles.metaLine}>
                    <Text style={styles.bold}>Between:</Text> {report.from || '-'} and {report.to || '-'}
                  </Text>
                  <Text style={styles.metaLine}>
                    <Text style={styles.bold}>Side of street:</Text> {report.side}
                  </Text>
                  {report.notes ? (
                    <Text style={styles.metaLine}>
                      <Text style={styles.bold}>Notes:</Text> {report.notes}
                    </Text>
                  ) : null}
                  <Text style={styles.metaLine}>
                    <Text style={styles.bold}>Photos:</Text> {(report.photos || []).length} attached in app
                  </Text>
                  {(report.photos || []).length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {(report.photos || []).map((uri, pIdx) => (
                          <TouchableOpacity key={pIdx} onPress={() => setFullscreenPhoto(uri)} activeOpacity={0.85}>
                            <Image
                              source={{ uri }}
                              style={{
                                width: 84,
                                height: 84,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: '#E5E3DC',
                              }}
                            />
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>
                  )}
                </View>

                {(report.signs || []).map((s, idx) => (
                  <View key={idx} style={styles.signBlock}>
                    <Text style={styles.signTitle}>
                      Sign {idx + 1}: {s.type}
                    </Text>
                    {(s.conds || []).map((c, j) => (
                      <Text key={j} style={styles.signCondLine}>
                        • {getRuleText(c)} {c.arrow ? `${c.arrow}` : ''} | {getDayText(c)} | {getTimeText(c)}
                      </Text>
                    ))}
                    <View style={styles.platesRow}>
                      {(s.conds || []).map((c, j) => (
                        <View key={j} style={styles.plateItem}>
                          <SignPlate condition={c} scale={0.6} />
                        </View>
                      ))}
                    </View>
                  </View>
                ))}

                {/* QR Access Controls (matching Website Sign Report modal) */}
                {(() => {
                  const cur = activeReport || report;
                  const isActive = Boolean(cur.qrToken && !cur.qrTokenRevoked);
                  return (
                    <View
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: '#E5E3DC',
                        paddingTop: 12,
                        marginTop: 4,
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      {isActive ? (
                        <>
                          <TouchableOpacity
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 8,
                              borderWidth: 1,
                              borderColor: '#DCD8C9',
                              backgroundColor: '#FFFFFF',
                            }}
                            onPress={() => Linking.openURL(ApiService.getReportQrUrl(cur))}
                          >
                            <Text style={{ color: '#141413', fontSize: 12, fontWeight: '600' }}>
                              Open Public Report
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 8,
                              borderWidth: 1,
                              borderColor: '#DCD8C9',
                              backgroundColor: '#FFFFFF',
                            }}
                            onPress={() => {
                              const url = ApiService.getReportQrUrl(cur);
                              Share.share({ message: url, url }).catch(() => {});
                            }}
                          >
                            <Text style={{ color: '#141413', fontSize: 12, fontWeight: '600' }}>
                              Share QR Link
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            disabled={qrBusy}
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 8,
                              borderWidth: 1,
                              borderColor: '#DCD8C9',
                              backgroundColor: '#FFFFFF',
                            }}
                            onPress={async () => {
                              setQrBusy(true);
                              try {
                                const res = await ApiService.revokeReportQr(cur.ref, true);
                                if (res.success) {
                                  const updated = { ...cur, qrTokenRevoked: true };
                                  setActiveReport(updated);
                                  onReportUpdated?.(updated);
                                  Alert.alert('QR Revoked', `Public QR access revoked for ${cur.ref}.`);
                                } else {
                                  Alert.alert('Error', res.message || 'Could not revoke QR.');
                                }
                              } finally {
                                setQrBusy(false);
                              }
                            }}
                          >
                            <Text style={{ color: '#C8102E', fontSize: 12, fontWeight: '600' }}>
                              Revoke QR
                            </Text>
                          </TouchableOpacity>
                        </>
                      ) : (
                        <TouchableOpacity
                          disabled={qrBusy}
                          style={{
                            paddingHorizontal: 14,
                            paddingVertical: 8,
                            borderRadius: 8,
                            backgroundColor: '#D97757',
                          }}
                          onPress={async () => {
                            setQrBusy(true);
                            try {
                              const res = await ApiService.revokeReportQr(cur.ref, false);
                              if (res.success) {
                                const updated = {
                                  ...cur,
                                  qrToken: res.qrToken || cur.qrToken,
                                  qrTokenRevoked: false,
                                };
                                setActiveReport(updated);
                                onReportUpdated?.(updated);
                                Alert.alert('QR Active', `Public QR access active for ${cur.ref}.`);
                              } else {
                                Alert.alert('Error', res.message || 'Could not re-issue QR.');
                              }
                            } finally {
                              setQrBusy(false);
                            }
                          }}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>
                            {cur.qrTokenRevoked ? 'Re-issue QR Token' : 'Generate QR Token'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })()}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
      <ImageViewerModal
        uri={fullscreenPhoto}
        onClose={() => setFullscreenPhoto(null)}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeBtn: {
    paddingVertical: 4,
    paddingRight: 8,
  },
  closeBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  topTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  shareBtn: {
    paddingVertical: 4,
    paddingLeft: 4,
  },
  shareBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#DCD8C9',
  },
  pdfHeader: {
    backgroundColor: '#D97757',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  pdfHeaderTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  pdfBody: {
    padding: 18,
  },
  singleCode: {
    fontSize: 24,
    fontWeight: '700',
    color: '#141413',
    textAlign: 'center',
    marginTop: 4,
  },
  singleQrBox: {
    alignItems: 'center',
    marginVertical: 14,
  },
  singleRef: {
    fontSize: 13,
    color: '#6B6A63',
    textAlign: 'center',
    marginBottom: 14,
  },
  metaSection: {
    borderTopWidth: 1,
    borderTopColor: '#E3E0D3',
    paddingTop: 12,
    marginBottom: 8,
  },
  metaLine: {
    fontSize: 13,
    color: '#141413',
    lineHeight: 20,
  },
  bold: {
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#E3E0D3',
    marginVertical: 10,
  },
  signBlock: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0EDE4',
  },
  signTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#141413',
    marginBottom: 4,
  },
  signCondLine: {
    fontSize: 12,
    color: '#333330',
    marginLeft: 8,
    lineHeight: 18,
  },
  platesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  plateItem: {},
  officerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E3E0D3',
    paddingVertical: 10,
    gap: 10,
  },
  officerItemLeft: {
    flex: 1,
  },
  officerItemQr: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#141413',
  },
  itemSub: {
    fontSize: 11,
    color: '#6B6A63',
    marginTop: 2,
  },
  itemCond: {
    fontSize: 11,
    color: '#141413',
    marginTop: 2,
  },
});