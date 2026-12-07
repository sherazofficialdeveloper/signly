import React from 'react';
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

export const getArrowPrimitives = (arrow: string): ArrowPrimitives | null => {
  if (!arrow || arrow === 'no') return null;
  const y = 158;
  const headPath = (x: number, s: number) => `M${x} ${y}L${x - s * 15} ${y - 11}L${x - s * 15} ${y + 11}Z`;
  const one = (x1: number, x2: number) => {
    const s = x2 > x1 ? 1 : -1;
    return {
      line: { x1, y1: y, x2: x2 - s * 13, y2: y },
      head: { d: headPath(x2, s) }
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
      heads: [{ d: headPath(18, -1) }, { d: headPath(102, 1) }]
    };
  }
  return { lines: [], heads: [], fallbackText: arrow };
};

export const SignPlate: React.FC<SignPlateProps> = ({ condition, scale = 1 }) => {
  const r = getRuleText(condition);
  const arrow = condition.arrow || '';
  const { col, isBlue, sub, base } = parseSignPlateRule(r);

  const width = 100 * scale;
  const height = 150 * scale;

  const wrapperStyle: React.CSSProperties = {
    width,
    height,
    display: 'inline-block',
    borderRadius: 6,
    boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
    backgroundColor: '#FFFFFF',
    flexShrink: 0
  };

  if (!r) {
    return (
      <div style={wrapperStyle}>
        <svg width={width} height={height} viewBox="0 0 120 180">
          <rect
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
          <text
            x="60"
            y="100"
            textAnchor="middle"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight="bold"
            fontSize="36"
            fill="#B0AEA5"
          >
            ?
          </text>
        </svg>
      </div>
    );
  }

  const words = base.split(/\s+/);
  const nsx = r === 'No Stopping';
  const isCircleSign = r === 'No Parking' || nsx;
  const d = getDayText(condition).toUpperCase();
  const t = getTimeText(condition).toUpperCase();

  const wrapWords = (text: string, maxLen: number) => {
    const list: string[] = [];
    let cur = '';
    text.split(' ').forEach((x) => {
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

  const prim = getArrowPrimitives(arrow);

  return (
    <div style={wrapperStyle}>
      <svg width={width} height={height} viewBox="0 0 120 180">
        <rect x="3" y="3" width="114" height="174" rx="8" fill="#FFFFFF" stroke={col} strokeWidth="5" />

        {isBlue ? (
          <>
            <g transform="translate(38,10)">
              <rect width="44" height="44" rx="5" fill="#0057B8" />
              <circle cx="17" cy="8" r="3.4" fill="#FFFFFF" />
              <path
                d="M17 14V25H28L32 35H37"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M17 19H26"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M24.1 20.9A10 10 0 1 0 25.2 33.7"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <text
              x="60"
              y="70"
              textAnchor="middle"
              fontFamily="Arial, Helvetica, sans-serif"
              fontWeight="bold"
              fontSize="11"
              fill={col}
            >
              DISABLED
            </text>
            <text
              x="60"
              y="84"
              textAnchor="middle"
              fontFamily="Arial, Helvetica, sans-serif"
              fontWeight="bold"
              fontSize="11"
              fill={col}
            >
              PARKING
            </text>
          </>
        ) : isCircleSign ? (
          <>
            <circle cx="60" cy="49" r="30" fill="#FFFFFF" stroke="#C8102E" strokeWidth="6" />
            <text
              x="60"
              y="63"
              textAnchor="middle"
              fontFamily="Arial, Helvetica, sans-serif"
              fontWeight="bold"
              fontSize="40"
              fill="#000000"
            >
              {nsx ? 'S' : 'P'}
            </text>
            <line x1="39" y1="28" x2="81" y2="70" stroke="#C8102E" strokeWidth="5" />
            <line x1="81" y1="28" x2="39" y2="70" stroke="#C8102E" strokeWidth="5" />
          </>
        ) : words.length === 1 ? (
          <text
            x="60"
            y="58"
            textAnchor="middle"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight="bold"
            fontSize={base.length > 8 ? 16 : base.length > 4 ? 24 : 38}
            fill={col}
          >
            {base.toUpperCase()}
          </text>
        ) : (
          (() => {
            const lines = wrapWords(base.toUpperCase(), 9).slice(0, 4);
            const z = lines.length > 3 ? 13 : lines.length > 2 ? 15 : 20;
            return lines.map((line, i) => (
              <text
                key={i}
                x="60"
                y={30 + i * (z + 4)}
                textAnchor="middle"
                fontFamily="Arial, Helvetica, sans-serif"
                fontWeight="bold"
                fontSize={z}
                fill={col}
              >
                {line}
              </text>
            ));
          })()
        )}

        {sub ? (
          <text
            x="60"
            y="82"
            textAnchor="middle"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight="bold"
            fontSize="14"
            fill={col}
          >
            {sub}
          </text>
        ) : null}

        <line x1="16" y1="92" x2="104" y2="92" stroke={col} strokeWidth="2" />

        {t ? (
          <text
            x="60"
            y="112"
            textAnchor="middle"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight="bold"
            fontSize={t.length > 11 ? 11 : 13}
            fill={col}
          >
            {t}
          </text>
        ) : null}

        {d ? (
          <text
            x="60"
            y="130"
            textAnchor="middle"
            fontFamily="Arial, Helvetica, sans-serif"
            fontWeight="bold"
            fontSize={d.length > 14 ? 9 : 12}
            fill={col}
          >
            {d}
          </text>
        ) : null}

        {prim ? (
          prim.fallbackText ? (
            <text
              x="60"
              y="168"
              textAnchor="middle"
              fontFamily="Arial, Helvetica, sans-serif"
              fontWeight="bold"
              fontSize="32"
              fill={col}
            >
              {prim.fallbackText}
            </text>
          ) : (
            <g>
              {prim.lines.map((l, idx) => (
                <line key={`l-${idx}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={col} strokeWidth="6" />
              ))}
              {prim.heads.map((h, idx) => (
                <path key={`h-${idx}`} d={h.d} fill={col} />
              ))}
            </g>
          )
        ) : null}
      </svg>
    </div>
  );
};

