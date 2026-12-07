import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Area, Report } from '../types';

export interface GpsReportPoint {
  r: Report;
  lat: number;
  lng: number;
}

interface CoverageMapProps {
  areas: Area[];
  gpsPoints: GpsReportPoint[];
  isDrawing: boolean;
  draftPoints: [number, number][];
  editingCode?: string | null;
  onAddDraftPoint: (point: [number, number]) => void;
  onChangeDraftPoints: (points: [number, number][]) => void;
  onSelectArea?: (area: Area) => void;
}

const DEFAULT_CENTER: [number, number] = [-38.1499, 144.3617];
const DEFAULT_ZOOM = 13;
const DRAW_THEME_COLOR = '#6C6BFA';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function summarizeReportRules(report: Report): string {
  const rules: string[] = [];
  for (const sign of report.signs || []) {
    for (const cond of sign.conds || []) {
      const label = cond.rule === 'Custom' ? cond.custom || 'Custom' : cond.rule;
      if (label && !rules.includes(label)) {
        rules.push(label);
      }
    }
  }
  return rules.length > 0 ? rules.join(', ') : 'No conditions recorded';
}

function roundCoord(val: number): number {
  return Number(val.toFixed(6));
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

function createVertexIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: 'coverage-vertex-handle',
    html: `<div title="Point ${index + 1} (drag to move)" style="width:14px;height:14px;border-radius:50%;background:${DRAW_THEME_COLOR};border:2.5px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.35);cursor:grab;"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7]
  });
}

function createMidpointIcon(): L.DivIcon {
  return L.divIcon({
    className: 'coverage-midpoint-handle',
    html: `<div title="Drag to bend / add vertex" style="width:11px;height:11px;border-radius:50%;background:#FFFFFF;border:2.5px solid ${DRAW_THEME_COLOR};box-shadow:0 1px 3px rgba(0,0,0,0.3);cursor:grab;opacity:0.95;"></div>`,
    iconSize: [11, 11],
    iconAnchor: [5.5, 5.5]
  });
}

export const CoverageMap: React.FC<CoverageMapProps> = ({
  areas,
  gpsPoints,
  isDrawing,
  draftPoints,
  editingCode = null,
  onAddDraftPoint,
  onChangeDraftPoints,
  onSelectArea
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const areasLayerRef = useRef<L.LayerGroup | null>(null);
  const reportsLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  const isDrawingRef = useRef(isDrawing);
  const isDraggingHandleRef = useRef(false);
  const onAddDraftPointRef = useRef(onAddDraftPoint);
  const onChangeDraftPointsRef = useRef(onChangeDraftPoints);
  const onSelectAreaRef = useRef(onSelectArea);

  const [tileWarning, setTileWarning] = useState(false);

  useEffect(() => {
    isDrawingRef.current = isDrawing;
  }, [isDrawing]);

  useEffect(() => {
    onAddDraftPointRef.current = onAddDraftPoint;
  }, [onAddDraftPoint]);

  useEffect(() => {
    onChangeDraftPointsRef.current = onChangeDraftPoints;
  }, [onChangeDraftPoints]);

  useEffect(() => {
    onSelectAreaRef.current = onSelectArea;
  }, [onSelectArea]);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: true
    });

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    });

    let failedTiles = 0;
    tileLayer.on('tileerror', () => {
      failedTiles += 1;
      if (failedTiles >= 3) {
        setTileWarning(true);
      }
    });
    tileLayer.on('tileload', () => {
      failedTiles = 0;
      setTileWarning(false);
    });

    tileLayer.addTo(map);

    const areasLayer = L.layerGroup().addTo(map);
    const reportsLayer = L.layerGroup().addTo(map);
    const draftLayer = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!isDrawingRef.current) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      onAddDraftPointRef.current([lat, lng]);
      if (!isDrawingRef.current || isDraggingHandleRef.current) return;
      onAddDraftPointRef.current([roundCoord(e.latlng.lat), roundCoord(e.latlng.lng)]);
    });

    mapRef.current = map;
    areasLayerRef.current = areasLayer;
    reportsLayerRef.current = reportsLayer;
    draftLayerRef.current = draftLayer;

    // Ensure Leaflet recalculates size when layout changes (desktop <-> mobile)
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      areasLayerRef.current = null;
      reportsLayerRef.current = null;
      draftLayerRef.current = null;
    };
  }, []);

  // Render saved area polygons (skip the one actively being edited when draftPoints covers it)
  useEffect(() => {
    const layer = areasLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    areas.forEach((area) => {
      if (!area.poly || area.poly.length < 3) return;
      const isEditing = editingCode === area.code;
      if (isEditing && draftPoints.length >= 3) return;

      const poly = L.polygon(area.poly as L.LatLngExpression[], {
        color: isEditing ? DRAW_THEME_COLOR : '#D97757',
        weight: isEditing ? 3 : 2,
        fillColor: isEditing ? DRAW_THEME_COLOR : '#D97757',
        fillOpacity: isEditing ? 0.26 : 0.14
      });

      const title = `${area.code} · ${area.name || `Area ${area.code}`}`;
      poly.bindTooltip(escapeHtml(title), {
        sticky: true,
        direction: 'top'
      });

      const suburbsText = (area.suburbs || []).length > 0 ? area.suburbs.join(', ') : 'No suburbs assigned';
      poly.bindPopup(
        `<div style="font-family:sans-serif;font-size:12px;line-height:1.45;min-width:160px;">
          <div style="font-weight:700;color:#141413;margin-bottom:2px;">${escapeHtml(title)}</div>
          <div style="color:#6B6A63;">Suburbs: ${escapeHtml(suburbsText)}</div>
        </div>`
      );

      poly.on('click', () => {
        if (!isDrawingRef.current && !isDraggingHandleRef.current && onSelectAreaRef.current) {
          onSelectAreaRef.current(area);
        }
      });

      poly.addTo(layer);
    });
  }, [areas, editingCode, draftPoints.length]);

  // Render filtered GPS report pins
  useEffect(() => {
    const layer = reportsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    gpsPoints.forEach(({ r, lat, lng }) => {
      const halo = L.circleMarker([lat, lng], {
        radius: 14,
        color: '#D97757',
        weight: 0,
        fillColor: '#D97757',
        fillOpacity: 0.2,
        interactive: false
      });
      halo.addTo(layer);

      const marker = L.circleMarker([lat, lng], {
        radius: 6,
        color: '#FFFFFF',
        weight: 2,
        fillColor: '#C15F3C',
        fillOpacity: 0.95
      });

      const areaDisplay = r.paymentAreaNo || r.areaCode || 'Unassigned';
      const dateStr = (r.submitted || r.created || '').slice(0, 10) || '—';
      const officerStr = r.officer?.name ? `${r.officer.name}${r.officer.no ? ` (#${r.officer.no})` : ''}` : 'Unassigned';
      const locationStr = [r.street, r.suburb].filter(Boolean).join(', ') || 'Unknown location';

      marker.bindPopup(
        `<div style="font-family:sans-serif;font-size:12px;line-height:1.45;min-width:190px;">
          <div style="font-weight:700;color:#141413;margin-bottom:4px;">${escapeHtml(r.ref)} · ${escapeHtml(dateStr)}</div>
          <div><b>Location:</b> ${escapeHtml(locationStr)}</div>
          <div><b>Area / Payment No:</b> ${escapeHtml(areaDisplay)}</div>
          <div><b>Conditions:</b> ${escapeHtml(summarizeReportRules(r))}</div>
          <div><b>Officer:</b> ${escapeHtml(officerStr)}</div>
        </div>`
      );

      marker.addTo(layer);
    });
  }, [gpsPoints]);

  // Render live #6C6BFA drawing/editing polygon with draggable vertices & edge midpoint handles
  useEffect(() => {
    const layer = draftLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();

    if (draftPoints.length === 0) return;

    let livePolygon: L.Polygon | null = null;
    let livePolyline: L.Polyline | null = null;

    if (draftPoints.length >= 3) {
      livePolygon = L.polygon(draftPoints as L.LatLngExpression[], {
        color: DRAW_THEME_COLOR,
        weight: 2.5,
        fillColor: DRAW_THEME_COLOR,
        fillOpacity: 0.28,
        interactive: false
      }).addTo(layer);
    } else if (draftPoints.length === 2) {
      livePolyline = L.polyline(draftPoints as L.LatLngExpression[], {
        color: DRAW_THEME_COLOR,
        weight: 2.5,
        dashArray: '6 4',
        interactive: false
      }).addTo(layer);
    }

    // Draggable vertex markers
    draftPoints.forEach((pt, idx) => {
      const marker = L.marker(pt, {
        draggable: true,
        icon: createVertexIcon(idx),
        zIndexOffset: 500
      });

      marker.bindTooltip(`Point ${idx + 1}`, { direction: 'top' });

      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
      });

      marker.on('dragstart', () => {
        isDraggingHandleRef.current = true;
        map.dragging.disable();
      });

      marker.on('drag', () => {
        const ll = marker.getLatLng();
        const preview = draftPoints.map((p, pIdx) =>
          pIdx === idx ? ([roundCoord(ll.lat), roundCoord(ll.lng)] as [number, number]) : p
        );
        if (livePolygon) {
          livePolygon.setLatLngs(preview as L.LatLngExpression[]);
        } else if (livePolyline) {
          livePolyline.setLatLngs(preview as L.LatLngExpression[]);
        }
      });

      marker.on('dragend', () => {
        const ll = marker.getLatLng();
        const next = draftPoints.map((p, pIdx) =>
          pIdx === idx ? ([roundCoord(ll.lat), roundCoord(ll.lng)] as [number, number]) : p
        );
        map.dragging.enable();
        onChangeDraftPointsRef.current(next);
        window.setTimeout(() => {
          isDraggingHandleRef.current = false;
        }, 60);
      });

      marker.addTo(layer);
    });

    // Interactive edge midpoint handles (when 3+ vertices form a closed polygon)
    if (draftPoints.length >= 3) {
      const n = draftPoints.length;
      for (let i = 0; i < n; i++) {
        const p1 = draftPoints[i];
        const p2 = draftPoints[(i + 1) % n];
        const mid: [number, number] = [roundCoord((p1[0] + p2[0]) / 2), roundCoord((p1[1] + p2[1]) / 2)];

        const midMarker = L.marker(mid, {
          draggable: true,
          icon: createMidpointIcon(),
          zIndexOffset: 400
        });

        midMarker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
        });

        midMarker.on('dragstart', () => {
          isDraggingHandleRef.current = true;
          map.dragging.disable();
        });

        midMarker.on('drag', () => {
          const ll = midMarker.getLatLng();
          const inserted: [number, number] = [roundCoord(ll.lat), roundCoord(ll.lng)];
          const preview = [...draftPoints.slice(0, i + 1), inserted, ...draftPoints.slice(i + 1)];
          if (livePolygon) {
            livePolygon.setLatLngs(preview as L.LatLngExpression[]);
          }
        });

        midMarker.on('dragend', () => {
          const ll = midMarker.getLatLng();
          const inserted: [number, number] = [roundCoord(ll.lat), roundCoord(ll.lng)];
          const next = [...draftPoints.slice(0, i + 1), inserted, ...draftPoints.slice(i + 1)];
          map.dragging.enable();
          onChangeDraftPointsRef.current(next);
          window.setTimeout(() => {
            isDraggingHandleRef.current = false;
          }, 60);
        });

        midMarker.addTo(layer);
      }
    }
  }, [draftPoints]);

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
    const map = mapRef.current;
    if (!map) return;
    const targetCoords = getClusterCoords(allBoundsCoords);
    if (targetCoords.length === 0) {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
      return;
    }
    if (targetCoords.length === 1) {
      map.setView(targetCoords[0], 15);
      return;
    }
    const bounds = L.latLngBounds(targetCoords);
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  };

  // Auto-fit when data or filters change (never interrupt while actively drawing)
  useEffect(() => {
    if (isDrawing) return;
    fitMapToData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitSignature]);

  return (
    <div style={{ position: 'relative', width: '100%', isolation: 'isolate', zIndex: 1 }}>
      {tileWarning && (
        <div
          role="status"
          style={{
            marginBottom: '8px',
            padding: '8px 12px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--line)',
            backgroundColor: 'var(--card-subtle)',
            color: 'var(--clayDark)',
            fontSize: '12px'
          }}
        >
          Street map tiles failed to load (offline or OpenStreetMap blocked). Coordinates and polygons remain active.
        </div>
      )}

      <div
        ref={containerRef}
        aria-label="Interactive street coverage map"
        style={{
          width: '100%',
          height: '420px',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--line)',
          overflow: 'hidden',
          cursor: isDrawing ? 'crosshair' : 'grab',
          backgroundColor: 'var(--card-subtle)'
        }}
      />

      <button
        type="button"
        onClick={fitMapToData}
        className="btn btn-secondary btn-sm"
        style={{
          position: 'absolute',
          top: tileWarning ? '48px' : '10px',
          right: '10px',
          zIndex: 800,
          backgroundColor: 'var(--card)',
          boxShadow: '0 2px 6px rgba(0,0,0,0.12)'
        }}
      >
        Fit map
      </button>
    </div>
  );
};

