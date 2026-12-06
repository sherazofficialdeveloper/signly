import {
  parseSignPlateRule,
  getArrowPrimitives,
  renderArrowSvgString,
  getRuleText,
  getDayText,
  getTimeText,
} from '../src/components/SignPlate';
import { ARROW_OPTIONS, ROAD, RULES, getRulesForSignType } from '../src/constants/data';
import { Condition } from '../src/types';

const makeCond = (overrides: Partial<Condition> = {}): Condition => ({
  rule: '1P',
  custom: '',
  speed: '60',
  arrow: '',
  day: '',
  dayText: '',
  days: [],
  time: '',
  timeText: '',
  start: '08:00',
  end: '18:00',
  ...overrides,
});

describe('1P / TICKET sign rendering and blank defaults', () => {
  test('RULES matches HTML restriction options without inventing extra TICKET combinations', () => {
    expect(RULES).toEqual([
      '1P',
      '1P Meter',
      '2P',
      '2P Meter',
      '3P',
      '3P Meter',
      '4P',
      '4P Meter',
      '1/2P',
      '1/4P',
      'Ticket',
      'Permit Zone',
      'No Parking',
      'No Stopping',
      'Loading Zone',
      'Bus Zone',
      'Taxi Zone',
      'Disabled Parking',
      'Other',
      'Custom',
    ]);
  });

  test('sign types and arrow choices match the HTML form', () => {
    expect(ROAD).toEqual(['Speed Limit', 'Give Way / Stop', 'Other', 'Custom']);
    expect(getRulesForSignType('Parking Restrictions')).toBe(RULES);
    expect(getRulesForSignType('Road Rules / Safety signs')).toBe(ROAD);
    expect(ARROW_OPTIONS).toEqual([
      { value: '', label: 'No arrow' },
      { value: '←', label: '← Left' },
      { value: '→', label: '→ Right' },
      { value: '↔', label: '← → Both directions' },
      { value: '→ ←', label: '→ ← Facing each other' },
    ]);
  });

  test.each(['1P', '2P', '3P', '4P', '1/2P', '1/4P'])(
    'selecting %s alone does NOT add TICKET',
    (rule) => {
      const parsed = parseSignPlateRule(rule);
      expect(parsed.base).toBe(rule);
      expect(parsed.sub).toBe('');
      expect(parsed.col).toBe('#00693E');
    }
  );

  test.each(['Ticket', 'TICKET'])(
    'selecting %s alone renders TICKET without inventing a P value',
    (rule) => {
      const parsed = parseSignPlateRule(rule);
      expect(parsed.base).toBe(rule);
      expect(parsed.sub).toBe('');
    }
  );

  test.each([
    ['1P TICKET', '1P'],
    ['1P Ticket', '1P'],
    ['2P TICKET', '2P'],
    ['3P TICKET', '3P'],
    ['4P TICKET', '4P'],
    ['1/2P TICKET', '1/2P'],
    ['1/4P TICKET', '1/4P'],
  ])('selecting %s renders base %s with TICKET subtitle', (input, expectedBase) => {
    const parsed = parseSignPlateRule(input);
    expect(parsed.base).toBe(expectedBase);
    expect(parsed.sub).toBe('TICKET');
  });

  test('meter suffix renders METER subtitle', () => {
    const parsed = parseSignPlateRule('2P Meter');
    expect(parsed.base).toBe('2P');
    expect(parsed.sub).toBe('METER');
  });

  test('AS 1742.11 colors: Permit Zone is Red and Disabled Parking is Blue', () => {
    expect(parseSignPlateRule('Permit Zone').col).toBe('#C8102E');
    expect(parseSignPlateRule('Disabled Parking').col).toBe('#0057B8');
  });

  test('blank Days and Time defaults remain empty strings and explicit values are preserved', () => {
    const blank = makeCond();
    expect(getDayText(blank)).toBe('');
    expect(getTimeText(blank)).toBe('');

    const explicit = makeCond({ day: 'Mon–Fri', time: '9am–5pm' });
    expect(getDayText(explicit)).toBe('Mon–Fri');
    expect(getTimeText(explicit)).toBe('9am–5pm');
  });

  test('custom rule preserves user input for getRuleText', () => {
    expect(getRuleText(makeCond({ rule: 'Custom', custom: '1P TICKET' }))).toBe('1P TICKET');
  });

  test('geometric SVG arrows match updated HTML AR() geometry for all directions', () => {
    expect(getArrowPrimitives('')).toBeNull();
    expect(getArrowPrimitives('no')).toBeNull();

    const left = getArrowPrimitives('←');
    expect(left?.lines).toEqual([{ x1: 81, y1: 158, x2: 52, y2: 158 }]);
    expect(left?.heads[0].d).toBe('M39 158L54 147L54 169Z');

    const right = getArrowPrimitives('→');
    expect(right?.lines).toEqual([{ x1: 39, y1: 158, x2: 68, y2: 158 }]);
    expect(right?.heads[0].d).toBe('M81 158L66 147L66 169Z');

    const facing = getArrowPrimitives('→ ←');
    expect(facing?.lines).toHaveLength(2);
    expect(facing?.heads).toHaveLength(2);

    const both = getArrowPrimitives('↔');
    expect(both?.lines).toEqual([{ x1: 33, y1: 158, x2: 87, y2: 158 }]);
    expect(both?.heads).toHaveLength(2);

    const svg = renderArrowSvgString('→', '#00693E', s => String(s));
    expect(svg).toContain('<line x1="39" y1="158" x2="68" y2="158" stroke="#00693E" stroke-width="6"/>');
    expect(svg).toContain('<path d="M81 158L66 147L66 169Z" fill="#00693E"/>');
  });
});

