import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Image,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Circle, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { ThemeColors } from '../constants/theme';
import { AreaItem, SignReport } from '../types';

export interface MobileGpsPoint {
  r: SignReport;
  lat: number;
  lng: number;
}

interface MobileCoverageMapProps {
  theme: ThemeColors;
  areas: AreaItem[];
  gpsPoints: MobileGpsPoint[];
  isDrawing: boolean;
  draftPoints: [number, number][];
  editingCode?: string | null;
  onAddDraftPoint: (point: [number, number]) => void;
  onChangeDraftPoints: (points: [number, number][]) => void;
  onSelectArea?: (area: AreaItem) => void;
  onInteractionChange?: (active: boolean) => void;
}

const DEFAULT_CENTER: [number, number] = [-38.1499, 144.3617];
const DEFAULT_ZOOM = 13;
const MIN_ZOOM = 4;
const MAX_ZOOM = 18;
const TILE_SIZE = 256;
const MAP_HEIGHT = 320;
const DRAW_COLOR = '#6C6BFA';

function roundCoord(val: number): number {
  return Number(val.toFixed(6));
}

function clampLat(lat: number): number {
  return Math.max(-85.051128, Math.min(85.051128, lat));
}

function lngToWorldX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * TILE_SIZE * Math.pow(2, zoom);
}

function latToWorldY(lat: number, zoom: number): number {
  const rad = (clampLat(lat) * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    TILE_SIZE *
    Math.pow(2, zoom)
  );
}

function worldToLatLng(wx: number, wy: number, zoom: number): [number, number] {
  const n = TILE_SIZE * Math.pow(2, zoom);
  const lng = (wx / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * wy) / n)));
  const lat = (latRad * 180) / Math.PI;
  return [roundCoord(clampLat(lat)), roundCoord(lng)];
}

function metersToPixels(meters: number, lat: number, zoom: number): number {
  const metersPerPx =
    (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
  return meters / Math.max(0.01, metersPerPx);
}

function summarizeRules(report: SignReport): string {
  const rules: string[] = [];
  (report.signs || []).forEach((s) => {
    (s.conds || []).forEach((c) => {
      const label = c.rule === 'Custom' ? c.custom || 'Custom' : c.rule;
      if (label && !rules.includes(label)) {
        rules.push(label);
      }
    });
  });
  return rules.length > 0 ? rules.join(', ') : 'No conditions recorded';
}

function getClusterCoords(coords: [number, number][]): [number, number][] {
  if (coords.length <= 1) return coords;
  const sortedLats = [...coords.map((c) => c[0])].sort((a, b) => a - b);
  const sortedLngs = [...coords.map((c) => c[1])].sort((a, b) => a - b);
  const medLat = sortedLats[Math.floor(sortedLats.length / 2)];
  const medLng = sortedLngs[Math.floor(sortedLngs.length / 2)];
  const clustered = coords.filter(
    (c) => Math.abs(c[0] - medLat) <= 5 && Math.abs(c[1] - medLng) <= 5
  );
  return clustered.length > 0 ? clustered : coords;
}

export const MobileCoverageMap: React.FC<MobileCoverageMapProps> = ({
  theme,
  areas,
  gpsPoints,
  isDrawing,
  draftPoints,
  editingCode = null,
  onAddDraftPoint,
  onChangeDraftPoints,
  onSelectArea,
  onInteractionChange,
}) => {
  const [layout, setLayout] = useState({ width: 340, height: MAP_HEIGHT });
  const [center, setCenter] = useState<[number, number]>(DEFAULT_CENTER);
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [tileWarning, setTileWarning] = useState(false);
  const [selectedReport, setSelectedReport] = useState<SignReport | null>(null);

  const failedTilesRef = useRef(0);
  const dragHandleRef = useRef<{ index: number; moved: boolean } | null>(null);
  const panRef = useRef<{
    startX: number;
    startY: number;
    startCenter: [number, number];
    moved: boolean;
  } | null>(null);
  const frozenViewRef = useRef<{ center: [number, number]; zoom: number } | null>(null);

  const allBoundsCoords = useMemo<[number, number][]>(() => {
    const coords: [number, number][] = [];
    gpsPoints.forEach((p) => coords.push([p.lat, p.lng]));
    areas.forEach((a) => {
      if (a.poly && a.poly.length >= 3) {
        a.poly.forEach((pt) => coords.push([pt[0], pt[1]]));
      }
    });
    return coords;
  }, [gpsPoints, areas]);

  const fitSignature = useMemo(() => {
    return `${gpsPoints.map((p) => `${p.r.ref}:${p.lat},${p.lng}`).join('|')}::${areas
      .map((a) => `${a.code}:${a.poly?.length || 0}`)
      .join('|')}`;
  }, [gpsPoints, areas]);

  const fitMapToData = () => {
    const targetCoords = getClusterCoords(allBoundsCoords);
    if (targetCoords.length === 0) {
      setCenter(DEFAULT_CENTER);
      setZoom(DEFAULT_ZOOM);
      return;
    }
    if (targetCoords.length === 1) {
      setCenter(targetCoords[0]);
      setZoom(15);
      return;
    }
    const lats = targetCoords.map((c) => c[0]);
    const lngs = targetCoords.map((c) => c[1]);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const midLat = (minLat + maxLat) / 2;
    const midLng = (minLng + maxLng) / 2;

    let bestZoom = MAX_ZOOM;
    const padW = Math.max(100, layout.width - 64);
    const padH = Math.max(100, MAP_HEIGHT - 64);
    for (let z = 16; z >= MIN_ZOOM; z--) {
      const dx = Math.abs(lngToWorldX(maxLng, z) - lngToWorldX(minLng, z));
      const dy = Math.abs(latToWorldY(minLat, z) - latToWorldY(maxLat, z));
      if (dx <= padW && dy <= padH) {
        bestZoom = z;
        break;
      }
      bestZoom = z;
    }
    setCenter([midLat, midLng]);
    setZoom(bestZoom);
  };

  useEffect(() => {
    if (isDrawing) return;
    fitMapToData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitSignature]);

  const viewCenter = frozenViewRef.current ? frozenViewRef.current.center : center;
  const viewZoom = frozenViewRef.current ? frozenViewRef.current.zoom : zoom;

  const centerWorldX = lngToWorldX(viewCenter[1], viewZoom);
  const centerWorldY = latToWorldY(viewCenter[0], viewZoom);
  const topLeftWorldX = centerWorldX - layout.width / 2;
  const topLeftWorldY = centerWorldY - MAP_HEIGHT / 2;

  const project = (pt: [number, number]): [number, number] => [
    lngToWorldX(pt[1], viewZoom) - topLeftWorldX,
    latToWorldY(pt[0], viewZoom) - topLeftWorldY,
  ];

  const unproject = (px: number, py: number): [number, number] =>
    worldToLatLng(topLeftWorldX + px, topLeftWorldY + py, viewZoom);

  // Visible OSM tiles
  const tiles = useMemo(() => {
    const maxTile = Math.pow(2, viewZoom);
    const minTx = Math.floor(topLeftWorldX / TILE_SIZE);
    const maxTx = Math.floor((topLeftWorldX + layout.width) / TILE_SIZE);
    const minTy = Math.floor(topLeftWorldY / TILE_SIZE);
    const maxTy = Math.floor((topLeftWorldY + MAP_HEIGHT) / TILE_SIZE);
    const list: { key: string; url: string; left: number; top: number }[] = [];

    for (let tx = minTx; tx <= maxTx; tx++) {
      for (let ty = minTy; ty <= maxTy; ty++) {
        if (ty < 0 || ty >= maxTile) continue;
        const wrappedTx = ((tx % maxTile) + maxTile) % maxTile;
        list.push({
          key: `${viewZoom}-${tx}-${ty}`,
          url: `https://tile.openstreetmap.org/${viewZoom}/${wrappedTx}/${ty}.png`,
          left: tx * TILE_SIZE - topLeftWorldX,
          top: ty * TILE_SIZE - topLeftWorldY,
        });
      }
    }
    return list;
  }, [viewZoom, topLeftWorldX, topLeftWorldY, layout.width]);

  const findNearestHandle = (px: number, py: number) => {
    if (draftPoints.length === 0) return null;

    let bestVIdx = -1;
    let bestVDist = 24;
    draftPoints.forEach((pt, idx) => {
      const [vx, vy] = project(pt);
      const d = Math.hypot(px - vx, py - vy);
      if (d <= bestVDist) {
        bestVDist = d;
        bestVIdx = idx;
      }
    });
    if (bestVIdx !== -1) return { type: 'vertex' as const, index: bestVIdx };

    if (draftPoints.length >= 3) {
      let bestMIdx = -1;
      let bestMDist = 20;
      for (let i = 0; i < draftPoints.length; i++) {
        const p1 = draftPoints[i];
        const p2 = draftPoints[(i + 1) % draftPoints.length];
        const mid: [number, number] = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
        const [mx, my] = project(mid);
        const d = Math.hypot(px - mx, py - my);
        if (d <= bestMDist) {
          bestMDist = d;
          bestMIdx = i;
        }
      }
      if (bestMIdx !== -1) return { type: 'midpoint' as const, index: bestMIdx };
    }
    return null;
  };

  const findNearestGpsPoint = (px: number, py: number): SignReport | null => {
    let best: SignReport | null = null;
    let bestDist = 22;
    gpsPoints.forEach(({ r, lat, lng }) => {
      const [gx, gy] = project([lat, lng]);
      const d = Math.hypot(px - gx, py - gy);
      if (d <= bestDist) {
        bestDist = d;
        best = r;
      }
    });
    return best;
  };

  const handleGrant = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    const hit = findNearestHandle(locationX, locationY);
    if (hit) {
      frozenViewRef.current = { center, zoom };
      onInteractionChange?.(true);
      if (hit.type === 'vertex') {
        dragHandleRef.current = { index: hit.index, moved: false };
      } else {
        const p1 = draftPoints[hit.index];
        const p2 = draftPoints[(hit.index + 1) % draftPoints.length];
        const mid: [number, number] = [
          roundCoord((p1[0] + p2[0]) / 2),
          roundCoord((p1[1] + p2[1]) / 2),
        ];
        const insertAt = hit.index + 1;
        onChangeDraftPoints([
          ...draftPoints.slice(0, insertAt),
          mid,
          ...draftPoints.slice(insertAt),
        ]);
        dragHandleRef.current = { index: insertAt, moved: true };
      }
      panRef.current = null;
      return;
    }

    dragHandleRef.current = null;
    panRef.current = {
      startX: locationX,
      startY: locationY,
      startCenter: center,
      moved: false,
    };
    onInteractionChange?.(true);
  };

  const handleMove = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    if (dragHandleRef.current) {
      const targetIdx = dragHandleRef.current.index;
      dragHandleRef.current.moved = true;
      const pt = unproject(locationX, locationY);
      onChangeDraftPoints(draftPoints.map((p, i) => (i === targetIdx ? pt : p)));
      return;
    }
    if (panRef.current) {
      const dx = locationX - panRef.current.startX;
      const dy = locationY - panRef.current.startY;
      if (Math.hypot(dx, dy) > 6) {
        panRef.current.moved = true;
        const startWX = lngToWorldX(panRef.current.startCenter[1], zoom);
        const startWY = latToWorldY(panRef.current.startCenter[0], zoom);
        setCenter(worldToLatLng(startWX - dx, startWY - dy, zoom));
      }
    }
  };

  const handleRelease = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    onInteractionChange?.(false);

    if (dragHandleRef.current) {
      dragHandleRef.current = null;
      frozenViewRef.current = null;
      return;
    }

    const wasPanMove = panRef.current?.moved ?? false;
    panRef.current = null;
    if (wasPanMove) return;

    if (isDrawing) {
      onAddDraftPoint(unproject(locationX, locationY));
      return;
    }

    const hitReport = findNearestGpsPoint(locationX, locationY);
    if (hitReport) {
      setSelectedReport(hitReport);
      return;
    }

    setSelectedReport(null);
  };

  const handleTerminate = () => {
    dragHandleRef.current = null;
    panRef.current = null;
    frozenViewRef.current = null;
    onInteractionChange?.(false);
  };

  return (
    <View style={{ width: '100%' }}>
      {tileWarning && (
        <View
          style={[
            styles.warningBanner,
            { backgroundColor: theme.in, borderColor: theme.line },
          ]}
        >
          <Text style={{ color: theme.clayDark, fontSize: 12 }}>
            Street map tiles failed to load (offline or blocked). Coordinates and polygons remain active.
          </Text>
        </View>
      )}

      <View
        onLayout={(e: LayoutChangeEvent) =>
          setLayout({
            width: Math.max(200, e.nativeEvent.layout.width),
            height: MAP_HEIGHT,
          })
        }
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={handleGrant}
        onResponderMove={handleMove}
        onResponderRelease={handleRelease}
        onResponderTerminate={handleTerminate}
        style={[
          styles.mapFrame,
          { borderColor: theme.line, backgroundColor: theme.in },
        ]}
      >
        {/* Real OpenStreetMap Street Tiles */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {tiles.map((t) => (
            <Image
              key={t.key}
              source={{
                uri: t.url,
                headers: { 'User-Agent': 'i-Sign-Mobile/1.0' },
              }}
              onError={() => {
                failedTilesRef.current += 1;
                if (failedTilesRef.current >= 3) {
                  setTileWarning(true);
                }
              }}
              onLoad={() => {
                failedTilesRef.current = 0;
                if (tileWarning) setTileWarning(false);
              }}
              style={{
                position: 'absolute',
                left: t.left,
                top: t.top,
                width: TILE_SIZE,
                height: TILE_SIZE,
              }}
            />
          ))}
        </View>

        {/* Vector Overlays: Saved Polygons, GPS Points + 50m Circles, Live #6C6BFA Draft Polygon */}
        <Svg
          pointerEvents="none"
          width={layout.width}
          height={MAP_HEIGHT}
          style={StyleSheet.absoluteFill}
        >
          {areas.map((ar) => {
            if (!ar.poly || ar.poly.length < 3) return null;
            if (editingCode === ar.code && draftPoints.length >= 3) return null;
            const q = ar.poly.map(project);
            const isEditing = editingCode === ar.code;
            return (
              <React.Fragment key={ar.code}>
                <Polygon
                  points={q.map((p) => p.join(',')).join(' ')}
                  fill={isEditing ? DRAW_COLOR : '#D97757'}
                  fillOpacity={isEditing ? 0.26 : 0.16}
                  stroke={isEditing ? DRAW_COLOR : '#D97757'}
                  strokeWidth={2}
                />
                <SvgText
                  x={q[0][0]}
                  y={q[0][1] - 6}
                  fill={isEditing ? DRAW_COLOR : '#C15F3C'}
                  fontWeight="bold"
                  fontSize="12"
                >
                  {ar.code}
                </SvgText>
              </React.Fragment>
            );
          })}

          {gpsPoints.map(({ r, lat, lng }) => {
            const [gx, gy] = project([lat, lng]);
            const radius50m = Math.max(10, metersToPixels(50, lat, viewZoom));
            const isSelected = selectedReport?.ref === r.ref;
            return (
              <React.Fragment key={r.ref}>
                <Circle
                  cx={gx}
                  cy={gy}
                  r={radius50m}
                  fill="#D97757"
                  fillOpacity={0.2}
                />
                <Circle
                  cx={gx}
                  cy={gy}
                  r={isSelected ? 8 : 6}
                  fill="#C15F3C"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </React.Fragment>
            );
          })}

          {draftPoints.length > 0 && (
            <>
              {draftPoints.length >= 3 ? (
                <Polygon
                  points={draftPoints.map(project).map((p) => p.join(',')).join(' ')}
                  fill={DRAW_COLOR}
                  fillOpacity={0.28}
                  stroke={DRAW_COLOR}
                  strokeWidth={2.5}
                />
              ) : (
                <Polyline
                  points={draftPoints.map(project).map((p) => p.join(',')).join(' ')}
                  fill="none"
                  stroke={DRAW_COLOR}
                  strokeWidth={2.5}
                  strokeDasharray="6,4"
                />
              )}
              {draftPoints.length >= 3 &&
                draftPoints.map((pt, idx) => {
                  const nextPt = draftPoints[(idx + 1) % draftPoints.length];
                  const mid: [number, number] = [
                    (pt[0] + nextPt[0]) / 2,
                    (pt[1] + nextPt[1]) / 2,
                  ];
                  const [mx, my] = project(mid);
                  return (
                    <Circle
                      key={`mid-${idx}`}
                      cx={mx}
                      cy={my}
                      r={6.5}
                      fill="#FFFFFF"
                      stroke={DRAW_COLOR}
                      strokeWidth={2.5}
                    />
                  );
                })}
              {draftPoints.map((pt, idx) => {
                const [px, py] = project(pt);
                return (
                  <Circle
                    key={`v-${idx}`}
                    cx={px}
                    cy={py}
                    r={8.5}
                    fill={DRAW_COLOR}
                    stroke="#FFFFFF"
                    strokeWidth={2.5}
                  />
                );
              })}
            </>
          )}
        </Svg>

        {/* Top-left Zoom Controls */}
        <View style={styles.zoomControls}>
          <TouchableOpacity
            onPress={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
            style={[styles.ctrlBtn, { backgroundColor: theme.card, borderColor: theme.line }]}
            accessibilityLabel="Zoom in"
          >
            <Text style={[styles.ctrlBtnText, { color: theme.ink }]}>+</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
            style={[styles.ctrlBtn, { backgroundColor: theme.card, borderColor: theme.line }]}
            accessibilityLabel="Zoom out"
          >
            <Text style={[styles.ctrlBtnText, { color: theme.ink }]}>−</Text>
          </TouchableOpacity>
        </View>

        {/* Top-right Fit Map Control */}
        <TouchableOpacity
          onPress={fitMapToData}
          style={[styles.fitBtn, { backgroundColor: theme.card, borderColor: theme.line }]}
        >
          <Text style={{ color: theme.ink, fontSize: 12, fontWeight: '600' }}>Fit map</Text>
        </TouchableOpacity>

        {/* Bottom-right OSM Attribution */}
        <View style={styles.attribution}>
          <Text style={{ fontSize: 10, color: '#141413' }}>© OpenStreetMap</Text>
        </View>

        {/* Selected GPS Marker Popup Card */}
        {selectedReport && (
          <View
            style={[
              styles.popupCard,
              { backgroundColor: theme.card, borderColor: theme.line },
            ]}
          >
            <View style={styles.popupHeader}>
              <Text style={{ fontWeight: '700', fontSize: 12, color: theme.ink, flex: 1 }}>
                {selectedReport.ref} · {(selectedReport.submitted || selectedReport.created || '').slice(0, 10) || '—'}
              </Text>
              <TouchableOpacity onPress={() => setSelectedReport(null)}>
                <Text style={{ color: theme.mute, fontSize: 14, fontWeight: '700', paddingHorizontal: 4 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 11, color: theme.ink }}>
              Location: {[selectedReport.street, selectedReport.suburb].filter(Boolean).join(', ') || 'Unknown'}
            </Text>
            <Text style={{ fontSize: 11, color: theme.ink }}>
              Area / Payment No: {selectedReport.paymentAreaNo || selectedReport.areaCode || 'Unassigned'}
            </Text>
            <Text style={{ fontSize: 11, color: theme.mute }} numberOfLines={2}>
              Conditions: {summarizeRules(selectedReport)}
            </Text>
            <Text style={{ fontSize: 11, color: theme.mute }}>
              Officer: {selectedReport.officer?.name || 'Unassigned'}
            </Text>
          </View>
        )}
      </View>

      {areas.some((a) => a.poly && a.poly.length >= 3) && onSelectArea && !isDrawing && (
        <Text style={{ color: theme.mute, fontSize: 11, marginTop: 4 }}>
          Tip: Tap a GPS pin for details, or tap Edit in Area coverage to reshape an area polygon.
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  warningBanner: {
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  mapFrame: {
    width: '100%',
    height: MAP_HEIGHT,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  zoomControls: {
    position: 'absolute',
    top: 10,
    left: 10,
    gap: 6,
  },
  ctrlBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  ctrlBtnText: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  fitBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    elevation: 2,
  },
  attribution: {
    position: 'absolute',
    bottom: 4,
    right: 6,
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  popupCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 24,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 2,
    elevation: 4,
  },
  popupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
});

