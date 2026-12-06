
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Share,
  Linking,
  Image,
  LayoutChangeEvent,
  GestureResponderEvent,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import Svg, { Line, Polygon, Polyline, Circle, Text as SvgText } from 'react-native-svg';
import { Logo } from '../components/Logo';
import { MobileHeader } from '../components/MobileHeader';
import { LocationIcon, ChevronDownIcon } from '../components/Icons';
import { CustomPickerModal } from '../components/CustomPickerModal';
import { CalendarModal } from '../components/CalendarModal';
import { ImageViewerModal } from '../components/ImageViewerModal';
import { PdfViewerModal } from './PdfViewerModal';
import { ThemeColors } from '../constants/theme';
import { SUBURB_STREETS, STYPES, RULES, ROAD } from '../constants/data';
import { ApiService } from '../services/api';
import { AreaItem, ClientItem, SignReport, StaffUser } from '../types';
import { getRuleText } from '../components/SignPlate';

type LeaderTab = 'home' | 'reports' | 'map' | 'clients' | 'officers' | 'import';

interface PeopleLeadersScreenProps {
  theme: ThemeColors;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

const ALL_RULES = [...new Set([...RULES, ...ROAD])];
const SUBURB_NAMES = Object.keys(SUBURB_STREETS);

function parseGps(gps?: string): [number, number] | null {
  const m = /(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/.exec(gps || '');
  return m ? [parseFloat(m[1]), parseFloat(m[2])] : null;
}

function inPoly(p: [number, number], poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i];
    const [c, d] = poly[j];
    if ((b > p[1]) !== (d > p[1]) && p[0] < ((c - a) * (p[1] - b)) / (d - b) + a) {
      inside = !inside;
    }
  }
  return inside;
}

function geoAreaKm2(poly?: [number, number][] | null): number {
  if (!poly || poly.length < 3) return 0;
  const latAvg = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const k = Math.cos((latAvg * Math.PI) / 180);
  const q = poly.map((p) => [p[1] * k * 111.32, p[0] * 110.57]);
  let s = 0;
  q.forEach((p, i) => {
    const n = q[(i + 1) % q.length];
    s += p[0] * n[1] - n[0] * p[1];
  });
  return Math.abs(s / 2);
}

export const PeopleLeadersScreen: React.FC<PeopleLeadersScreenProps> = ({
  theme,
  onToggleTheme,
  onSignOut,
}) => {
  const [tab, setTab] = useState<LeaderTab>('home');
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<SignReport[]>([]);
  const [areas, setAreas] = useState<AreaItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [officers, setOfficers] = useState<StaffUser[]>([]);

  // Filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [calendarTarget, setCalendarTarget] = useState<'from' | 'to' | null>(null);
  const [pdfReport, setPdfReport] = useState<SignReport | null>(null);
  const [leaderPdfData, setLeaderPdfData] = useState<{
    reports: SignReport[];
    filters: any;
  } | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [openingRef, setOpeningRef] = useState<string | null>(null);
  const [fullscreenPhoto, setFullscreenPhoto] = useState<string | null>(null);
  const [fClient, setFClient] = useState('');
  const [fOfficer, setFOfficer] = useState('');
  const [fOfficerNo, setFOfficerNo] = useState('');
  const [fSuburb, setFSuburb] = useState('');
  const [fType, setFType] = useState('');
  const [fRule, setFRule] = useState('');
  const [fArea, setFArea] = useState('');

  // Picker modal state
  const [picker, setPicker] = useState<{
    visible: boolean;
    title: string;
    options: string[];
    value: string;
    onSelect: (v: string) => void;
  }>({ visible: false, title: '', options: [], value: '', onSelect: () => {} });

  // Map & Areas state
  const [drawMode, setDrawMode] = useState(false);
  const [drawPts, setDrawPts] = useState<[number, number][]>([]);
  const [mapLayout, setMapLayout] = useState({ width: 360, height: 260 });
  const [areaCode, setAreaCode] = useState('');
  const [areaName, setAreaName] = useState('');
  const [areaSuburbs, setAreaSuburbs] = useState<string[]>([]);

  // Clients state
  const [clientName, setClientName] = useState('');
  const [clientSuburbs, setClientSuburbs] = useState<string[]>([]);
  const [expandedSuburb, setExpandedSuburb] = useState<string | null>(null);

  // Import state
  const [importOfficerNo, setImportOfficerNo] = useState('');
  const [importJson, setImportJson] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [repRes, arRes, clRes, usrRes] = await Promise.all([
        ApiService.getReports().then((r) => r.reports),
        ApiService.getAreas().catch(() => []),
        ApiService.getClients().catch(() => []),
        ApiService.getUsers().catch(() => []),
      ]);
      setReports(repRes);
      setAreas(arRes);
      setClients(clRes);
      setOfficers(usrRes.filter((u) => u.role === 'officer'));
    } catch (err: any) {
      Alert.alert('Load Error', err?.message || 'Could not fetch data from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const areaOf = (r: SignReport): string => {
    if (r.areaCode) return r.areaCode;
    const g = parseGps(r.gps);
    for (const a of areas) {
      if (a.poly && a.poly.length >= 3 && g && inPoly(g, a.poly)) return a.code;
      if (a.suburbs && a.suburbs.includes(r.suburb) && !(a.poly && a.poly.length > 2)) {
        return a.code;
      }
    }
    return '';
  };

  const recentReports = useMemo(() => {
    const cutoff = Date.now() - 60 * 24 * 60 * 60 * 1000;
    return reports.filter((r) => {
      const ts = new Date(r.submitted || r.created || '').getTime();
      return Number.isFinite(ts) && ts >= cutoff;
    });
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const d = (r.submitted || r.created || '').slice(0, 10);
      const o = r.officer || { name: '', no: '' };
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      if (fClient && r.client !== fClient) return false;
      if (fOfficer && o.name !== fOfficer) return false;
      if (fOfficerNo && !String(o.no || '').includes(fOfficerNo)) return false;
      if (fSuburb && r.suburb !== fSuburb) return false;
      if (fType && !r.signs?.some((s) => s.type === fType)) return false;
      if (
        fRule &&
        !r.signs?.some((s) => s.conds?.some((c) => getRuleText(c) === fRule || c.rule === fRule))
      ) {
        return false;
      }
      if (fArea && areaOf(r) !== fArea) return false;
      return true;
    });
  }, [reports, areas, fromDate, toDate, fClient, fOfficer, fOfficerNo, fSuburb, fType, fRule, fArea]);

  const countBy = (list: SignReport[], fn: (r: SignReport) => string | string[]) => {
    const m: Record<string, number> = {};
    list.forEach((r) => {
      const k = fn(r);
      const arr = Array.isArray(k) ? k : [k];
      arr.forEach((z) => {
        if (z) m[z] = (m[z] || 0) + 1;
      });
    });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };

  const stCover = (sub: string) => {
    const ss = SUBURB_STREETS[sub] || [];
    const set = new Set<string>();
    reports.filter((r) => r.suburb === sub).forEach((r) => set.add(r.street));
    return { done: [...set].filter((s) => ss.includes(s)).length, total: ss.length };
  };

  const covOfArea = (a: AreaItem) => {
    const subs = a.suburbs || [];
    let d = 0;
    let t = 0;
    subs.forEach((s) => {
      const c = stCover(s);
      d += c.done;
      t += c.total;
    });
    return {
      d,
      t,
      pct: t ? Math.round((d / t) * 100) : 0,
      n: reports.filter((r) => areaOf(r) === a.code).length,
    };
  };

  const openPicker = (
    title: string,
    options: string[],
    value: string,
    onSelect: (v: string) => void
  ) => {
    setPicker({ visible: true, title, options, value, onSelect });
  };

  const clearFilters = () => {
    setFromDate('');
    setToDate('');
    setFClient('');
    setFOfficer('');
    setFOfficerNo('');
    setFSuburb('');
    setFType('');
    setFRule('');
    setFArea('');
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const csvText = await ApiService.exportReportsCsv({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        suburb: fSuburb || undefined,
        condition: fRule || undefined,
      });
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `i-Sign-reports-${stamp}.csv`;

      if (Platform.OS === 'android' && NativeModules.DownloadModule?.saveCsvWithNotification) {
        const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version) || 0;
        if (apiLevel >= 33 && PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS) {
          await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => {});
        }
        if (apiLevel > 0 && apiLevel < 29) {
          await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE).catch(() => {});
        }
        const saved = await NativeModules.DownloadModule.saveCsvWithNotification(csvText, filename);
        Alert.alert(
          'CSV Downloaded',
          `Saved ${saved?.filename || filename} to Downloads. Tap the notification to open it.`
        );
        return;
      }

      await Share.share({ message: csvText, title: filename });
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  // Map projection
  const mapProj = useMemo(() => {
    const W = 800;
    const H = 420;
    const pts = filteredReports
      .map((r) => ({ r, g: parseGps(r.gps) }))
      .filter((x): x is { r: SignReport; g: [number, number] } => x.g !== null);
    const all: [number, number][] = [
      ...pts.map((x) => x.g),
      ...areas.flatMap((a) => a.poly || []),
      ...drawPts,
    ];
    if (!all.length) return null;

    let a = Math.min(...all.map((p) => p[0]));
    let b = Math.max(...all.map((p) => p[0]));
    let c = Math.min(...all.map((p) => p[1]));
    let d = Math.max(...all.map((p) => p[1]));
    const pa = Math.max(0.004, (b - a) * 0.1);
    const pc = Math.max(0.004, (d - c) * 0.1);
    a -= pa;
    b += pa;
    c -= pc;
    d += pc;

    const k = Math.cos((((a + b) / 2) * Math.PI) / 180);
    const sc = Math.min(W / ((d - c) * k), H / (b - a));
    const ox = (W - (d - c) * k * sc) / 2;
    const oy = (H - (b - a) * sc) / 2;
    const P = (g: [number, number]): [number, number] => [
      ox + (g[1] - c) * k * sc,
      H - oy - (g[0] - a) * sc,
    ];

    return { W, H, a, c, k, sc, ox, oy, pts, P };
  }, [filteredReports, areas, drawPts]);

  const handleMapPress = (e: GestureResponderEvent) => {
    if (!drawMode || !mapProj) return;
    const { locationX, locationY } = e.nativeEvent;
    const x = (locationX / Math.max(1, mapLayout.width)) * 800;
    const y = (locationY / Math.max(1, mapLayout.height)) * 420;
    const lat = mapProj.a + (mapProj.H - mapProj.oy - y) / mapProj.sc;
    const lng = mapProj.c + (x - mapProj.ox) / (mapProj.k * mapProj.sc);
    setDrawPts((prev) => [...prev, [lat, lng]]);
  };

  const handleGenAreaCode = () => {
    let c = '';
    do {
      c = String(Math.floor(10000 + Math.random() * 90000));
    } while (areas.some((a) => a.code === c));
    setAreaCode(c);
  };

  const handleSaveArea = async () => {
    const code = areaCode.trim();
    if (!/^\d{5}$/.test(code)) {
      Alert.alert('Invalid Code', 'Area number must be exactly 5 digits.');
      return;
    }
    if (!areaSuburbs.length && drawPts.length < 3) {
      Alert.alert('Required', 'Pick at least one suburb or draw at least 3 corners on the map.');
      return;
    }
    setBusy(true);
    try {
      await ApiService.createArea({
        code,
        name: areaName.trim(),
        suburbs: areaSuburbs,
        poly: drawPts.length > 2 ? drawPts : null,
      });
      setAreaCode('');
      setAreaName('');
      setAreaSuburbs([]);
      setDrawPts([]);
      setDrawMode(false);
      await loadAll();
      Alert.alert('Saved', `Area ${code} saved.`);
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save area.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArea = (code: string) => {
    Alert.alert('Delete Area', `Delete area ${code}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await ApiService.deleteArea(code);
            await loadAll();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to delete area');
          }
        },
      },
    ]);
  };

  const handleSaveClient = async () => {
    if (!clientName.trim()) {
      Alert.alert('Required', 'Enter a client name.');
      return;
    }
    setBusy(true);
    try {
      await ApiService.createClient({ name: clientName.trim(), suburbs: clientSuburbs });
      setClientName('');
      setClientSuburbs([]);
      await loadAll();
      Alert.alert('Saved', 'Client saved.');
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not save client.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteClient = (c: ClientItem) => {
    Alert.alert('Remove Client', `Remove ${c.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await ApiService.deleteClient(c._id || c.name);
            await loadAll();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to delete client');
          }
        },
      },
    ]);
  };

  const handleImport = async () => {
    let parsed: any;
    try {
      parsed = JSON.parse(importJson);
    } catch {
      Alert.alert('Invalid JSON', 'Please paste valid JSON from the i-Sign app.');
      return;
    }
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    setBusy(true);
    try {
      const res = await ApiService.importReports(arr, importOfficerNo || undefined);
      setImportJson('');
      await loadAll();
      Alert.alert('Imported', `${res.importedCount || arr.length} report(s) imported.`);
    } catch (err: any) {
      Alert.alert('Import Failed', err?.message || 'Could not import reports.');
    } finally {
      setBusy(false);
    }
  };

  const renderBreakdown = (title: string, entries: [string, number][]) => (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
      <Text style={[styles.subTitle, { color: theme.ink }]}>{title}</Text>
      {entries.length === 0 ? (
        <Text style={[styles.mut, { color: theme.mute, marginTop: 6 }]}>No data</Text>
      ) : (
        entries.slice(0, 12).map(([k, v]) => (
          <View key={k} style={styles.rowBetween}>
            <Text style={{ color: theme.ink, fontSize: 13, flex: 1 }} numberOfLines={1}>
              {k}
            </Text>
            <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 13 }}>{v}</Text>
          </View>
        ))
      )}
    </View>
  );

  const renderFilters = () => (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
      <View style={styles.two}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: theme.mute }]}>From date</Text>
          <TouchableOpacity
            style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
            onPress={() => setCalendarTarget('from')}
          >
            <Text style={{ color: fromDate ? theme.ink : theme.mute }} numberOfLines={1}>
              {fromDate || 'Select date'}
            </Text>
            <ChevronDownIcon size={16} color={theme.mute} />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: theme.mute }]}>To date</Text>
          <TouchableOpacity
            style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
            onPress={() => setCalendarTarget('to')}
          >
            <Text style={{ color: toDate ? theme.ink : theme.mute }} numberOfLines={1}>
              {toDate || 'Select date'}
            </Text>
            <ChevronDownIcon size={16} color={theme.mute} />
          </TouchableOpacity>
        </View>
      </View>

      <Text style={[styles.label, { color: theme.mute }]}>Client</Text>
      <TouchableOpacity
        style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
        onPress={() =>
          openPicker('Client', ['All clients', ...clients.map((c) => c.name)], fClient || 'All clients', (v) =>
            setFClient(v === 'All clients' ? '' : v)
          )
        }
      >
        <Text style={{ color: theme.ink, flex: 1 }} numberOfLines={1}>{fClient || 'All clients'}</Text>
        <ChevronDownIcon size={16} color={theme.mute} />
      </TouchableOpacity>

      <View style={styles.two}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: theme.mute }]}>Suburb</Text>
          <TouchableOpacity
            style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
            onPress={() =>
              openPicker('Suburb', ['All suburbs', ...SUBURB_NAMES], fSuburb || 'All suburbs', (v) =>
                setFSuburb(v === 'All suburbs' ? '' : v)
              )
            }
          >
            <Text style={{ color: theme.ink, flex: 1 }} numberOfLines={1}>
              {fSuburb || 'All suburbs'}
            </Text>
            <ChevronDownIcon size={16} color={theme.mute} />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: theme.mute }]}>Restriction</Text>
          <TouchableOpacity
            style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
            onPress={() =>
              openPicker('Restriction', ['All restrictions', ...ALL_RULES], fRule || 'All restrictions', (v) =>
                setFRule(v === 'All restrictions' ? '' : v)
              )
            }
          >
            <Text style={{ color: theme.ink, flex: 1 }} numberOfLines={1}>
              {fRule || 'All restrictions'}
            </Text>
            <ChevronDownIcon size={16} color={theme.mute} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.two}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: theme.mute }]}>Officer name</Text>
          <TouchableOpacity
            style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
            onPress={() =>
              openPicker(
                'Officer name',
                ['All officers', ...officers.map((o) => o.name)],
                fOfficer || 'All officers',
                (v) => setFOfficer(v === 'All officers' ? '' : v)
              )
            }
          >
            <Text style={{ color: theme.ink, flex: 1 }} numberOfLines={1}>
              {fOfficer || 'All officers'}
            </Text>
            <ChevronDownIcon size={16} color={theme.mute} />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: theme.mute }]}>Officer number</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line }]}
            value={fOfficerNo}
            onChangeText={setFOfficerNo}
            placeholder="e.g. 1042"
            placeholderTextColor={theme.mute}
          />
        </View>
      </View>

      <View style={styles.two}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: theme.mute }]}>Sign type</Text>
          <TouchableOpacity
            style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
            onPress={() =>
              openPicker('Sign type', ['All types', ...STYPES], fType || 'All types', (v) =>
                setFType(v === 'All types' ? '' : v)
              )
            }
          >
            <Text style={{ color: theme.ink, flex: 1 }} numberOfLines={1}>
              {fType || 'All types'}
            </Text>
            <ChevronDownIcon size={16} color={theme.mute} />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: theme.mute }]}>Payment Area No</Text>
          <TouchableOpacity
            style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
            onPress={() =>
              openPicker(
                'Payment Area No',
                ['All areas', ...areas.map((a) => a.code)],
                fArea || 'All areas',
                (v) => setFArea(v === 'All areas' ? '' : v)
              )
            }
          >
            <Text style={{ color: theme.ink, flex: 1 }} numberOfLines={1}>
              {fArea || 'All areas'}
            </Text>
            <ChevronDownIcon size={16} color={theme.mute} />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.btnSm, { borderColor: theme.line, marginTop: 10, alignSelf: 'flex-start' }]}
        onPress={clearFilters}
      >
        <Text style={{ color: theme.ink, fontSize: 13, fontWeight: '600' }}>Clear filters</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Sticky Header */}
      <MobileHeader
        theme={theme}
        sticky
        left="logo"
        logoSize={36}
        title={
          <>
            i-<Text style={{ color: theme.clay }}>Sign</Text> People Leaders
          </>
        }
        onSignOut={onSignOut}
        onToggleTheme={onToggleTheme}
      />

      {/* Nav Tabs (sticky below Header) */}
      <View style={{ borderBottomWidth: 1, borderBottomColor: theme.line }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.navScroll}
        >
          {(
            [
              ['home', 'Home'],
              ['reports', 'Reports'],
              ['map', 'Map & areas'],
              ['clients', 'Clients & streets'],
              ['officers', 'Officers'],
              ['import', 'Import'],
            ] as [LeaderTab, string][]
          ).map(([k, label]) => {
            const active = tab === k;
            return (
              <TouchableOpacity
                key={k}
                style={[
                  styles.navBtn,
                  {
                    backgroundColor: active ? theme.clay : 'transparent',
                    borderColor: active ? theme.clay : theme.line,
                  },
                ]}
                onPress={() => setTab(k)}
              >
                <Text style={{ color: active ? theme.on : theme.ink, fontWeight: '600', fontSize: 14 }}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={theme.clay} />
          <Text style={{ color: theme.mute, marginTop: 10 }}>Loading live data…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {tab === 'home' && (
            <>
              <View style={{ alignItems: 'center', paddingVertical: 16 }}>
                <Logo size={88} />
                <Text style={[styles.heroBrand, { color: theme.ink }]}>
                  i-<Text style={{ color: theme.clay }}>Sign</Text>
                </Text>
                <Text style={{ color: theme.mute, fontSize: 13, textAlign: 'center' }}>
                  Parking &amp; Road Signs Data – Back-end Management
                </Text>
                <Text style={{ color: theme.mute, fontSize: 12, textAlign: 'center', marginTop: 2 }}>
                  (Last 60 days)
                </Text>
              </View>

              <View style={styles.kpiGrid}>
                <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.line }]}>
                  <Text style={[styles.kpiVal, { color: theme.clay }]}>{recentReports.length}</Text>
                  <Text style={{ color: theme.mute, fontSize: 13 }}>Reports</Text>
                </View>
                <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.line }]}>
                  <Text style={[styles.kpiVal, { color: theme.clay }]}>
                    {new Set(recentReports.map((r) => r.suburb)).size}
                  </Text>
                  <Text style={{ color: theme.mute, fontSize: 13 }}>Suburbs covered</Text>
                </View>
                <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.line }]}>
                  <Text style={[styles.kpiVal, { color: theme.clay }]}>{officers.length}</Text>
                  <Text style={{ color: theme.mute, fontSize: 13 }}>Officers</Text>
                </View>
                <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.line }]}>
                  <Text style={[styles.kpiVal, { color: theme.clay }]}>{areas.length}</Text>
                  <Text style={{ color: theme.mute, fontSize: 13 }}>Areas</Text>
                </View>
              </View>

              {renderBreakdown('Reports by suburb', countBy(recentReports, (r) => r.suburb))}
              {renderBreakdown(
                'Reports by officer',
                countBy(recentReports, (r) => r.officer?.name || 'Unassigned')
              )}
              {renderBreakdown(
                'Top restrictions',
                countBy(recentReports, (r) => r.signs?.flatMap((s) => s.conds.map(getRuleText)) || [])
              )}
            </>
          )}

          {tab === 'reports' && (
            <>
              {renderFilters()}
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
                <View style={[styles.rowBetween, { flexWrap: 'wrap' }]}>
                  <Text style={[styles.cardTitle, { color: theme.ink }]}>
                    Report results – {filteredReports.length} of {reports.length}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={[styles.btnSm, { borderColor: theme.line }]}
                      disabled={openingRef === '__all__'}
                      onPress={() => {
                        if (filteredReports.length === 0) {
                          Alert.alert('No Reports', 'There are no reports matching the selected filters.');
                          return;
                        }
                        setOpeningRef('__all__');
                        setPdfReport(null);
                        setLeaderPdfData({
                          reports: filteredReports,
                          filters: {
                            fromDate,
                            toDate,
                            suburb: fSuburb,
                            condition: fRule,
                          },
                        });
                        setTimeout(() => {
                          setLeaderPdfData({
                            reports: filteredReports,
                            filters: {
                              fromDate,
                              toDate,
                              suburb: fSuburb,
                              condition: fRule,
                            },
                          });
                          setOpeningRef(null);
                        }, 20);
                      }}
                    >
                      <Text style={{ color: theme.ink, fontSize: 13, fontWeight: '600' }}>
                        {openingRef === '__all__' ? 'Opening…' : 'Download PDF'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btnSm, { backgroundColor: theme.clay, borderColor: theme.clay }]}
                      disabled={exportingCsv}
                      onPress={handleExportCsv}
                    >
                      <Text style={{ color: theme.on, fontSize: 13, fontWeight: '600' }}>
                        {exportingCsv ? 'Downloading…' : 'Download CSV'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {filteredReports.length === 0 ? (
                  <Text style={[styles.mut, { color: theme.mute, marginTop: 12 }]}>
                    No matching reports
                  </Text>
                ) : (
                  filteredReports.map((r) => (
                    <View
                      key={r.ref}
                      style={[styles.repItem, { borderTopColor: theme.line }]}
                    >
                      <View style={styles.rowBetween}>
                        <Text style={{ fontWeight: '700', color: theme.ink }}>
                          {r.code || r.ref}
                        </Text>
                        <Text style={{ color: theme.mute, fontSize: 12 }}>
                          {(r.submitted || r.created || '').slice(0, 10)}
                        </Text>
                      </View>
                      <Text style={{ color: theme.mute, fontSize: 12, marginTop: 2 }}>
                        {r.officer?.name || '–'} #{r.officer?.no || ''} · {r.client}
                      </Text>
                      <Text style={{ color: theme.ink, fontSize: 13, marginTop: 4 }}>
                        {r.street}, {r.suburb} ({r.side || '–'}) {areaOf(r) ? `· Area ${areaOf(r)}` : ''}
                      </Text>
                      {r.gps ? (
                        <TouchableOpacity
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}
                          onPress={() =>
                            Linking.openURL(
                              r.gps!.startsWith('http')
                                ? r.gps!
                                : `https://www.google.com/maps?q=${r.gps}`
                            )
                          }
                        >
                          <LocationIcon size={14} color={theme.clayDark} />
                          <Text style={{ color: theme.clayDark, fontSize: 12 }}>
                            Open in Maps
                          </Text>
                        </TouchableOpacity>
                      ) : null}

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {r.signs?.flatMap((s) => s.conds).map((c, idx) => (
                          <View
                            key={idx}
                            style={[styles.tag, { backgroundColor: theme.in, borderColor: theme.line }]}
                          >
                            <Text style={{ color: theme.ink, fontSize: 11 }}>
                              {getRuleText(c)} {c.arrow || ''}
                            </Text>
                          </View>
                        ))}
                      </View>

                      {r.photos && r.photos.length > 0 && (
                        <ScrollView horizontal style={{ marginTop: 8 }}>
                          {r.photos.map((uri, pIdx) => (
                            <TouchableOpacity key={pIdx} onPress={() => setFullscreenPhoto(uri)} activeOpacity={0.85}>
                              <Image
                                source={{ uri }}
                                style={{
                                  width: 56,
                                  height: 56,
                                  borderRadius: 8,
                                  marginRight: 6,
                                  borderWidth: 1,
                                  borderColor: theme.line,
                                }}
                              />
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      )}

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                        <TouchableOpacity
                          style={[styles.btnSm, { backgroundColor: theme.clay, borderColor: theme.clay }]}
                          disabled={openingRef === r.ref}
                          onPress={() => {
                            setOpeningRef(r.ref);
                            setTimeout(() => {
                              setPdfReport(r);
                              setOpeningRef(null);
                            }, 20);
                          }}
                        >
                          <Text style={{ color: theme.on, fontSize: 12, fontWeight: '600' }}>
                            {openingRef === r.ref ? 'Opening…' : 'QR / PDF'}
                          </Text>
                        </TouchableOpacity>
                        {r.qrToken && !r.qrTokenRevoked ? (
                          <>
                            <TouchableOpacity
                              style={[styles.btnSm, { borderColor: theme.line }]}
                              onPress={() => Linking.openURL(ApiService.getReportQrUrl(r))}
                            >
                              <Text style={{ color: theme.ink, fontSize: 12, fontWeight: '600' }}>
                                Open QR Page
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.btnSm, { borderColor: theme.line }]}
                              onPress={async () => {
                                const res = await ApiService.revokeReportQr(r.ref, true);
                                if (res.success) {
                                  setReports(prev =>
                                    prev.map(x =>
                                      x.ref === r.ref ? { ...x, qrTokenRevoked: true } : x
                                    )
                                  );
                                  Alert.alert('QR Revoked', `Public QR access revoked for ${r.ref}.`);
                                } else {
                                  Alert.alert('Error', res.message || 'Could not revoke QR.');
                                }
                              }}
                            >
                              <Text style={{ color: theme.clayDark, fontSize: 12, fontWeight: '600' }}>
                                Revoke QR
                              </Text>
                            </TouchableOpacity>
                          </>
                        ) : (
                          <TouchableOpacity
                            style={[styles.btnSm, { borderColor: theme.line }]}
                            onPress={async () => {
                              const res = await ApiService.revokeReportQr(r.ref, false);
                              if (res.success && res.qrToken) {
                                setReports(prev =>
                                  prev.map(x =>
                                    x.ref === r.ref
                                      ? { ...x, qrToken: res.qrToken, qrTokenRevoked: false }
                                      : x
                                  )
                                );
                                Alert.alert('QR Active', `New QR link generated for ${r.ref}.`);
                              } else {
                                Alert.alert('Error', res.message || 'Could not generate QR.');
                              }
                            }}
                          >
                            <Text style={{ color: theme.ink, fontSize: 12, fontWeight: '600' }}>
                              {r.qrTokenRevoked ? 'Re-issue QR' : 'Generate QR'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>
            </>
          )}

          {tab === 'map' && (
            <>
              {renderFilters()}
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: theme.ink }]}>Coverage map</Text>
                  <Text style={{ color: theme.mute, fontSize: 12 }}>
                    {filteredReports.filter((r) => parseGps(r.gps)).length} GPS points
                  </Text>
                </View>

                <View
                  onLayout={(e: LayoutChangeEvent) =>
                    setMapLayout({
                      width: e.nativeEvent.layout.width,
                      height: e.nativeEvent.layout.height,
                    })
                  }
                  onStartShouldSetResponder={() => drawMode}
                  onResponderRelease={handleMapPress}
                  style={[styles.mapBox, { borderColor: theme.line, backgroundColor: theme.in }]}
                >
                  {!mapProj ? (
                    <Text style={{ color: theme.mute, textAlign: 'center', padding: 24 }}>
                      No GPS points yet – submit reports with GPS or draw an area
                    </Text>
                  ) : (
                    <Svg width="100%" height={240} viewBox="0 0 800 420">
                      {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                        <Line
                          key={`vx${i}`}
                          x1={i * 100}
                          x2={i * 100}
                          y1={0}
                          y2={420}
                          stroke={theme.line}
                          strokeWidth={1}
                        />
                      ))}
                      {[1, 2, 3].map((i) => (
                        <Line
                          key={`hy${i}`}
                          y1={i * 105}
                          y2={i * 105}
                          x1={0}
                          x2={800}
                          stroke={theme.line}
                          strokeWidth={1}
                        />
                      ))}
                      {areas.map((ar) => {
                        if (!ar.poly || ar.poly.length < 3) return null;
                        const q = ar.poly.map(mapProj.P);
                        return (
                          <React.Fragment key={ar.code}>
                            <Polygon
                              points={q.map((p) => p.join(',')).join(' ')}
                              fill={theme.clay}
                              fillOpacity={0.14}
                              stroke={theme.clayDark}
                              strokeWidth={2}
                            />
                            <SvgText
                              x={q[0][0]}
                              y={q[0][1] - 6}
                              fill={theme.clayDark}
                              fontWeight="bold"
                              fontSize="16"
                            >
                              {ar.code}
                            </SvgText>
                          </React.Fragment>
                        );
                      })}
                      {mapProj.pts.map((x, idx) => {
                        const [px, py] = mapProj.P(x.g);
                        return (
                          <React.Fragment key={idx}>
                            <Circle
                              cx={px}
                              cy={py}
                              r={Math.max(8, (50 * mapProj.sc) / 111000)}
                              fill={theme.clay}
                              fillOpacity={0.2}
                            />
                            <Circle cx={px} cy={py} r={5} fill={theme.clayDark} />
                          </React.Fragment>
                        );
                      })}
                      {drawPts.length > 0 && (
                        <>
                          <Polyline
                            points={drawPts.map(mapProj.P).map((p) => p.join(',')).join(' ')}
                            fill="none"
                            stroke="#C8102E"
                            strokeWidth={2.5}
                            strokeDasharray="6,4"
                          />
                          {drawPts.map((pt, idx) => {
                            const [px, py] = mapProj.P(pt);
                            return <Circle key={idx} cx={px} cy={py} r={6} fill="#C8102E" />;
                          })}
                        </>
                      )}
                    </Svg>
                  )}
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity
                    style={[
                      styles.btnSm,
                      {
                        backgroundColor: drawMode ? theme.clay : 'transparent',
                        borderColor: drawMode ? theme.clay : theme.line,
                      },
                    ]}
                    onPress={() => setDrawMode(!drawMode)}
                  >
                    <Text style={{ color: drawMode ? theme.on : theme.ink, fontSize: 13, fontWeight: '600' }}>
                      {drawMode ? 'Tap map to add corners…' : 'Draw new area'}
                    </Text>
                  </TouchableOpacity>
                  {drawMode && (
                    <>
                      <TouchableOpacity
                        style={[styles.btnSm, { borderColor: theme.line }]}
                        onPress={() => setDrawPts((p) => p.slice(0, -1))}
                      >
                        <Text style={{ color: theme.ink, fontSize: 13 }}>Undo point</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.btnSm, { borderColor: theme.line }]}
                        onPress={() => {
                          setDrawMode(false);
                          setDrawPts([]);
                        }}
                      >
                        <Text style={{ color: theme.ink, fontSize: 13 }}>Cancel</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>

              {/* Add / Save Area Card */}
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
                <Text style={[styles.cardTitle, { color: theme.ink }]}>
                  {drawMode ? 'Save drawn area' : 'Add / edit area'}
                </Text>

                <Text style={[styles.label, { color: theme.mute }]}>5-digit area number</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    style={[
                      styles.input,
                      { flex: 1, backgroundColor: theme.in, color: theme.ink, borderColor: theme.line },
                    ]}
                    value={areaCode}
                    onChangeText={setAreaCode}
                    keyboardType="numeric"
                    maxLength={5}
                    placeholder="e.g. 10001"
                    placeholderTextColor={theme.mute}
                  />
                  <TouchableOpacity
                    style={[styles.btnSm, { borderColor: theme.line, justifyContent: 'center' }]}
                    onPress={handleGenAreaCode}
                  >
                    <Text style={{ color: theme.ink, fontWeight: '600' }}>Auto</Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.label, { color: theme.mute }]}>Name (optional)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line }]}
                  value={areaName}
                  onChangeText={setAreaName}
                  placeholder="e.g. Armstrong Creek North"
                  placeholderTextColor={theme.mute}
                />

                <Text style={[styles.label, { color: theme.mute }]}>
                  Suburbs in area ({areaSuburbs.length} selected)
                </Text>
                <TouchableOpacity
                  style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
                  onPress={() =>
                    openPicker('Add suburb to area', SUBURB_NAMES, '', (sub) => {
                      setAreaSuburbs((prev) =>
                        prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]
                      );
                    })
                  }
                >
                  <Text style={{ color: theme.ink }}>
                    {areaSuburbs.length ? areaSuburbs.join(', ') : 'Tap to toggle suburbs'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: theme.clay }]}
                  onPress={handleSaveArea}
                  disabled={busy}
                >
                  <Text style={[styles.btnText, { color: theme.on }]}>
                    Save area{drawPts.length > 2 ? ` (${drawPts.length} corners)` : ''}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Area Coverage List */}
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
                <Text style={[styles.cardTitle, { color: theme.ink }]}>Area coverage</Text>
                {areas.length === 0 ? (
                  <Text style={[styles.mut, { color: theme.mute, marginTop: 8 }]}>
                    No areas yet. Create one above; every area gets its own 5-digit number.
                  </Text>
                ) : (
                  areas.map((a) => {
                    const cov = covOfArea(a);
                    return (
                      <View key={a.code} style={[styles.repItem, { borderTopColor: theme.line }]}>
                        <View style={styles.rowBetween}>
                          <Text style={{ fontWeight: '700', color: theme.ink }}>
                            {a.code} {a.name ? `– ${a.name}` : ''}
                          </Text>
                          <TouchableOpacity onPress={() => handleDeleteArea(a.code)}>
                            <Text style={{ color: theme.clayDark, fontSize: 13, fontWeight: '600' }}>
                              Delete
                            </Text>
                          </TouchableOpacity>
                        </View>
                        <Text style={{ color: theme.mute, fontSize: 12, marginTop: 2 }}>
                          {(a.suburbs || []).join(', ') || 'Polygon area'}
                        </Text>
                        <Text style={{ color: theme.ink, fontSize: 12, marginTop: 4 }}>
                          {cov.n} reports · {cov.d}/{cov.t} streets ({cov.pct}%)
                          {a.poly ? ` · ${geoAreaKm2(a.poly).toFixed(2)} km²` : ''}
                        </Text>
                      </View>
                    );
                  })
                )}
              </View>
            </>
          )}

          {tab === 'clients' && (
            <>
              <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
                <Text style={[styles.cardTitle, { color: theme.ink }]}>Add client</Text>
                <Text style={[styles.label, { color: theme.mute }]}>Client name</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.in, color: theme.ink, borderColor: theme.line }]}
                  value={clientName}
                  onChangeText={setClientName}
                  placeholder="e.g. City of Greater Geelong"
                  placeholderTextColor={theme.mute}
                />

                <Text style={[styles.label, { color: theme.mute }]}>
                  Suburbs ({clientSuburbs.length} selected)
                </Text>
                <TouchableOpacity
                  style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
                  onPress={() =>
                    openPicker('Toggle suburb for client', SUBURB_NAMES, '', (sub) => {
                      setClientSuburbs((prev) =>
                        prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]
                      );
                    })
                  }
                >
                  <Text style={{ color: theme.ink }}>
                    {clientSuburbs.length ? clientSuburbs.join(', ') : 'Tap to toggle suburbs'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: theme.clay }]}
                  onPress={handleSaveClient}
                  disabled={busy}
                >
                  <Text style={[styles.btnText, { color: theme.on }]}>Save client</Text>
                </TouchableOpacity>
              </View>

              {clients.map((c) => (
                <View key={c.name} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
                  <View style={styles.rowBetween}>
                    <View>
                      <Text style={[styles.cardTitle, { color: theme.ink }]}>{c.name}</Text>
                      <Text style={{ color: theme.mute, fontSize: 12 }}>
                        {(c.suburbs || []).length} suburbs
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.btnSm, { borderColor: theme.line }]}
                      onPress={() => handleDeleteClient(c)}
                    >
                      <Text style={{ color: theme.ink, fontSize: 12 }}>Remove</Text>
                    </TouchableOpacity>
                  </View>

                  {(c.suburbs || []).slice(0, 15).map((s) => {
                    const v = stCover(s);
                    const open = expandedSuburb === `${c.name}-${s}`;
                    return (
                      <View key={s} style={{ marginTop: 8 }}>
                        <TouchableOpacity
                          onPress={() =>
                            setExpandedSuburb(open ? null : `${c.name}-${s}`)
                          }
                        >
                          <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 13 }}>
                            {open ? '▼ ' : '▶ '}
                            {s}{' '}
                            <Text style={{ color: theme.mute, fontWeight: '400' }}>
                              · {v.total} streets · {v.done} reported
                            </Text>
                          </Text>
                        </TouchableOpacity>
                        {open && (
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                            {(SUBURB_STREETS[s] || []).slice(0, 30).map((st) => (
                              <View
                                key={st}
                                style={[styles.tag, { backgroundColor: theme.in, borderColor: theme.line }]}
                              >
                                <Text style={{ color: theme.ink, fontSize: 11 }}>{st}</Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
            </>
          )}

          {tab === 'officers' && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
              <Text style={[styles.cardTitle, { color: theme.ink }]}>
                Field Officers ({officers.length})
              </Text>
              <Text style={[styles.mut, { color: theme.mute, marginTop: 4, marginBottom: 12 }]}>
                Officer logins are created and managed in Admin Control (bottom of the sign-in page).
              </Text>

              {officers.length === 0 ? (
                <Text style={{ color: theme.mute }}>No officers yet</Text>
              ) : (
                officers.map((o) => {
                  const count = o.reportsCount ?? reports.filter((r) => r.officer?.no === o.officerNo).length;
                  const isActive = o.isActive !== false;
                  return (
                    <View
                      key={o._id}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: theme.line,
                        backgroundColor: theme.in,
                        marginBottom: 10,
                        gap: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        {o.avatar ? (
                          <Image
                            source={{ uri: o.avatar }}
                            style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: theme.line }}
                          />
                        ) : (
                          <View
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 18,
                              backgroundColor: theme.card,
                              borderWidth: 1,
                              borderColor: theme.line,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ color: theme.ink, fontWeight: '700', fontSize: 14 }}>
                              {(o.name || 'O').charAt(0).toUpperCase()}
                            </Text>
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 14 }}>
                            {o.name}{' '}
                            {o.officerNo ? <Text style={{ color: theme.mute, fontWeight: '400' }}>#{o.officerNo}</Text> : null}
                          </Text>
                          <Text style={{ color: theme.mute, fontSize: 12 }} numberOfLines={1}>
                            {o.email || o.username || '–'}
                          </Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Text style={{ color: isActive ? '#2B6E4E' : '#C8102E', fontSize: 12, fontWeight: '600' }}>
                          ● {isActive ? 'Active' : 'Inactive'}
                        </Text>
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 999,
                            backgroundColor: '#EBF5F0',
                          }}
                        >
                          <Text style={{ color: '#2B6E4E', fontSize: 12, fontWeight: '600' }}>{count} reports</Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {tab === 'import' && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
              <Text style={[styles.cardTitle, { color: theme.ink }]}>Import reports from the app</Text>
              <Text style={[styles.mut, { color: theme.mute, marginTop: 4 }]}>
                In the i-Sign app, open a submitted report and copy its “Backend record (JSON)”. Paste one record, or an array of records, here.
              </Text>

              <Text style={[styles.label, { color: theme.mute }]}>Assign to officer</Text>
              <TouchableOpacity
                style={[styles.selectBox, { backgroundColor: theme.in, borderColor: theme.line }]}
                onPress={() =>
                  openPicker(
                    'Assign to officer',
                    ['Unassigned', ...officers.map((o) => `${o.name} #${o.officerNo || ''}`)],
                    importOfficerNo || 'Unassigned',
                    (val) => {
                      if (val === 'Unassigned') setImportOfficerNo('');
                      else {
                        const m = /#(\S+)$/.exec(val);
                        setImportOfficerNo(m ? m[1] : '');
                      }
                    }
                  )
                }
              >
                <Text style={{ color: theme.ink }}>
                  {importOfficerNo ? `Officer #${importOfficerNo}` : 'Unassigned'}
                </Text>
              </TouchableOpacity>

              <Text style={[styles.label, { color: theme.mute }]}>JSON</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    minHeight: 110,
                    textAlignVertical: 'top',
                    backgroundColor: theme.in,
                    color: theme.ink,
                    borderColor: theme.line,
                  },
                ]}
                multiline
                value={importJson}
                onChangeText={setImportJson}
                placeholder='{"ref":"...","code":"SGN-...","client":"..."}'
                placeholderTextColor={theme.mute}
              />

              <TouchableOpacity
                style={[styles.btn, { backgroundColor: theme.clay }]}
                onPress={handleImport}
                disabled={busy}
              >
                <Text style={[styles.btnText, { color: theme.on }]}>
                  {busy ? 'Importing…' : 'Import'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}

      <CustomPickerModal
        visible={picker.visible}
        title={picker.title}
        options={picker.options}
        selectedValue={picker.value}
        theme={theme}
        onSelect={picker.onSelect}
        onClose={() => setPicker((p) => ({ ...p, visible: false }))}
      />

      <CalendarModal
        visible={calendarTarget !== null}
        title={calendarTarget === 'from' ? 'From date' : 'To date'}
        value={calendarTarget === 'from' ? fromDate : toDate}
        theme={theme}
        onSelect={(val) => {
          if (calendarTarget === 'from') setFromDate(val);
          else if (calendarTarget === 'to') setToDate(val);
        }}
        onClose={() => setCalendarTarget(null)}
      />

      <PdfViewerModal
        visible={pdfReport !== null || leaderPdfData !== null}
        theme={theme}
        report={pdfReport}
        officerData={leaderPdfData}
        onReportUpdated={(updated) => {
          setReports((prev) => prev.map((x) => (x.ref === updated.ref ? updated : x)));
          setPdfReport(updated);
        }}
        onClose={() => {
          setPdfReport(null);
          setLeaderPdfData(null);
        }}
      />

      <ImageViewerModal
        uri={fullscreenPhoto}
        onClose={() => setFullscreenPhoto(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  hd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  hdTitle: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 19,
    fontWeight: '400',
  },
  ib: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navScroll: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  navBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
    maxWidth: 430,
    width: '100%',
    alignSelf: 'center',
  },
  heroBrand: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 40,
    fontWeight: '400',
    marginTop: 10,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 8,
  },
  kpiCard: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  kpiVal: { fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontSize: 28, fontWeight: '700' },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  cardTitle: { fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontSize: 18, fontWeight: '700' },
  subTitle: { fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontSize: 16, fontWeight: '700', marginBottom: 4 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  two: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 12, marginTop: 10, marginBottom: 4 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  selectBox: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  btn: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  btnText: { fontSize: 15, fontWeight: '600' },
  btnSm: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mut: { fontSize: 13 },
  repItem: { borderTopWidth: 1, paddingTop: 10, marginTop: 10 },
  tag: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  mapBox: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 10,
  },
});