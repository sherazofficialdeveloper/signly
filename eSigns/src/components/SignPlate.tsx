import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Rect, Circle, Line, G, Path, Text as SvgText } from 'react-native-svg';
import { Condition } from '../types';

interface SignPlateProps {
  condition: Condition;
  scale?: number;
}

export const getRuleText = (c: Condition): string => {
  if (c.rule === 'Custom') return c.custom || 'Custom';
  if (c.rule === 'Speed Limit') return 'Speed Limit ' + (c.speed || '60');
  if (c.rule === 'Speed Limit') return c.speed ? 'Speed Limit ' + c.speed : 'Speed Limit';
  return c.rule || '';
};

export const getDayText = (c: Condition): string => {
  if (c.day === 'Select days') {
    return c.days && c.days.length > 0 ? c.days.join(', ') : 'Select days';
  }
  if (c.day === 'Custom') return c.dayText || 'Custom';
  return c.day || '';
};

export const getTimeText = (c: Condition): string => {
  if (c.time === 'Custom') {
    return c.start && c.end ? `${c.start}–${c.end}` : 'Custom';
  }
  if (c.time === 'Custom text') return c.timeText || '';
  return c.time || '';
};

export const parseSignPlateRule = (r: string) => {
  const trimmed = r.trim();
  const isRed = /No Stopping|No Parking|Loading|Bus|Taxi|Speed|Give Way|Permit/.test(trimmed);
  const isBlue = /Disabled/.test(trimmed);
  const col = isRed ? '#C8102E' : isBlue ? '#0057B8' : '#00693E';
  const isMeter = /\bMeter$/i.test(trimmed);
  const isTicketSuffix = /\bTicket$/i.test(trimmed) && !/^Ticket$/i.test(trimmed);
  const sub = isMeter ? 'METER' : isTicketSuffix ? 'TICKET' : '';
  const base = trimmed.replace(/\s+(Meter|Ticket)$/i, '').trim();
  return { col, isRed, isBlue, sub, base };
};

export interface ArrowPrimitives {
  lines: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  heads: Array<{ d: string }>;
  fallbackText?: string;
}

/**
 * Computes geometric SVG arrow primitives matching the updated HTML AR(a, col) specification.
 */
export const getArrowPrimitives = (arrow: string): ArrowPrimitives | null => {
  if (!arrow || arrow === 'no') return null;
  const y = 158;
  const headPath = (x: number, s: number) => `M${x} ${y}L${x - s * 15} ${y - 11}L${x - s * 15} ${y + 11}Z`;
  const one = (x1: number, x2: number) => {
    const s = x2 > x1 ? 1 : -1;
    return {
      line: { x1, y1: y, x2: x2 - s * 13, y2: y },
      head: { d: headPath(x2, s) },
    };
  };

  if (arrow === '←') {
    const a = one(81, 39);
    return { lines: [a.line], heads: [a.head] };
  }
  if (arrow === '→') {
    const a = one(39, 81);
    return { lines: [a.line], heads: [a.head] };
  }
  if (arrow === '→ ←') {
    const l = one(12, 54);
    const r = one(108, 66);
    return { lines: [l.line, r.line], heads: [l.head, r.head] };
  }
  if (arrow === '← →' || arrow === '↔') {
    return {
      lines: [{ x1: 33, y1: y, x2: 87, y2: y }],
      heads: [{ d: headPath(18, -1) }, { d: headPath(102, 1) }],
    };
  }
  return { lines: [], heads: [], fallbackText: arrow };
};

export const renderArrowSvgString = (arrow: string, col: string, escHtml: (s: any) => string): string => {
  const prim = getArrowPrimitives(arrow);
  if (!prim) return '';
  if (prim.fallbackText) {
    return `<text x="60" y="168" font-size="32" text-anchor="middle" font-weight="bold" font-family="Arial,Helvetica,sans-serif" fill="${col}">${escHtml(prim.fallbackText)}</text>`;
  }
  const lines = prim.lines
    .map(l => `<line x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="${col}" stroke-width="6"/>`)
    .join('');
  const heads = prim.heads.map(h => `<path d="${h.d}" fill="${col}"/>`).join('');
  return `${lines}${heads}`;
};

export const SignPlate: React.FC<SignPlateProps> = ({ condition, scale = 1 }) => {
  const r = getRuleText(condition);
  const arrow = condition.arrow || '';

  // Determine Victorian AS 1742.11 standard color and optional sub-label
  const { col, isBlue, sub, base } = parseSignPlateRule(r);

  const width = 100 * scale;
  const height = 150 * scale;

  if (!r) {
    return (
      <View style={[styles.wrapper, { width, height }]}>
        <Svg width={width} height={height} viewBox="0 0 120 180">
          <Rect
            x="3"
            y="3"
            width="114"
            height="174"
            rx="8"
            fill="#FFFFFF"
            stroke="#B0AEA5"
            strokeWidth="4"
            strokeDasharray="6 4"
          />
          <SvgText
            x="60"
            y="100"
            textAnchor="middle"
            fontFamily="Arial"
            fontWeight="bold"
            fontSize="36"
            fill="#B0AEA5"
          >
            ?
          </SvgText>
        </Svg>
      </View>
    );
  }

  const words = base.split(/\s+/);

  const nsx = r === 'No Stopping';
  const isCircleSign = r === 'No Parking' || nsx;

  const d = getDayText(condition).toUpperCase();
  const t = getTimeText(condition).toUpperCase();

  // Helper for multi-line words
  const wrapWords = (text: string, maxLen: number) => {
    const list: string[] = [];
    let cur = '';
    text.split(' ').forEach(x => {
      if ((cur + ' ' + x).trim().length > maxLen && cur) {
        list.push(cur);
        cur = x;
      } else {
        cur = (cur + ' ' + x).trim();
      }
    });
    if (cur) list.push(cur);
    return list;
  };

  return (
    <View style={[styles.wrapper, { width, height }]}>
      <Svg width={width} height={height} viewBox="0 0 120 180">
        {/* White Sign Plate with standard border */}
        <Rect
          x="3"
          y="3"
          width="114"
          height="174"
          rx="8"
          fill="#FFFFFF"
          stroke={col}
          strokeWidth="5"
        />

        {/* Graphical Circle for No Parking / No Stopping */}
        {isBlue ? (
          <>
            <G transform="translate(38,10)">
              <Rect width="44" height="44" rx="5" fill="#0057B8" />
              <Circle cx="17" cy="8" r="3.4" fill="#FFFFFF" />
              <Path
                d="M17 14V25H28L32 35H37"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M17 19H26"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M24.1 20.9A10 10 0 1 0 25.2 33.7"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </G>
            <SvgText
              x="60"
              y="70"
              textAnchor="middle"
              fontFamily="Arial"
              fontWeight="bold"
              fontSize="11"
              fill={col}
            >
              DISABLED
            </SvgText>
            <SvgText
              x="60"
              y="84"
              textAnchor="middle"
              fontFamily="Arial"
              fontWeight="bold"
              fontSize="11"
              fill={col}
            >
              PARKING
            </SvgText>
          </>
        ) : isCircleSign ? (
          <>
            <Circle
              cx="60"
              cy="49"
              r="30"
              fill="#FFFFFF"
              stroke="#C8102E"
              strokeWidth="6"
            />
            <SvgText
              x="60"
              y="63"
              textAnchor="middle"
              fontFamily="Arial"
              fontWeight="bold"
              fontSize="40"
              fill="#000000"
            >
              {nsx ? 'S' : 'P'}
            </SvgText>
            <Line
              x1="81"
              y1="28"
              x2="39"
              y2="70"
              stroke="#C8102E"
              strokeWidth="5"
            />
          </>
        ) : words.length === 1 ? (
          <SvgText
            x="60"
            y="58"
            textAnchor="middle"
            fontFamily="Arial"
            fontWeight="bold"
            fontSize={base.length > 8 ? 16 : base.length > 4 ? 24 : 38}
            fill={col}
          >
            {base.toUpperCase()}
          </SvgText>
        ) : (
          (() => {
            const lines = wrapWords(base.toUpperCase(), 9).slice(0, 4);
            const z = lines.length > 3 ? 13 : lines.length > 2 ? 15 : 20;
            return lines.map((line, i) => (
              <SvgText
                key={i}
                x="60"
                y={30 + i * (z + 4)}
                textAnchor="middle"
                fontFamily="Arial"
                fontWeight="bold"
                fontSize={z}
                fill={col}
              >
                {line}
              </SvgText>
            ));
          })()
        )}

        {/* Subtitle: METER or TICKET */}
        {sub ? (
          <SvgText
            x="60"
            y="82"
            textAnchor="middle"
            fontFamily="Arial"
            fontWeight="bold"
            fontSize="14"
            fill={col}
          >
            {sub}
          </SvgText>
        ) : null}

        {/* Horizontal Divider Line */}
        <Line x1="16" y1="92" x2="104" y2="92" stroke={col} strokeWidth="2" />

        {/* Time Text */}
        {t ? (
          <SvgText
            x="60"
            y="112"
            textAnchor="middle"
            fontFamily="Arial"
            fontWeight="bold"
            fontSize={t.length > 11 ? 11 : 13}
            fill={col}
          >
            {t}
          </SvgText>
        ) : null}

        {/* Day Text */}
        {d ? (
          <SvgText
            x="60"
            y="130"
            textAnchor="middle"
            fontFamily="Arial"
            fontWeight="bold"
            fontSize={d.length > 14 ? 9 : 12}
            fill={col}
          >
            {d}
          </SvgText>
        ) : null}

        {/* Directional Arrow (Geometric SVG matching HTML AR()) */}
        {(() => {
          const prim = getArrowPrimitives(arrow);
          if (!prim) return null;
          if (prim.fallbackText) {
            return (
              <SvgText
                x="60"
                y="168"
                textAnchor="middle"
                fontFamily="Arial"
                fontWeight="bold"
                fontSize="32"
                fill={col}
              >
                {prim.fallbackText}
              </SvgText>
            );
          }
          return (
            <>
              {prim.lines.map((l, idx) => (
                <Line
                  key={`al-${idx}`}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  stroke={col}
                  strokeWidth="6"
                />
              ))}
              {prim.heads.map((h, idx) => (
                <Path key={`ah-${idx}`} d={h.d} fill={col} />
              ))}
            </>
          );
        })()}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
});
