export interface Condition {
  rule: string;
  custom?: string;
  speed?: string;
  arrow: string;
  day: string;
  dayText?: string;
  days?: string[];
  time: string;
  timeText?: string;
  start?: string;
  end?: string;
}

export interface Sign {
  type: string;
  conds: Condition[];
}

export interface SignReport {
  ref: string;
  code?: string;
  signCode: string;
  created?: string;
  submitted: string;
  updated: string | null;
  client: string;
  suburb: string;
  street: string;
  from: string;
  to: string;
  side: string;
  paymentAreaNo?: string;
  address: string;
  gps?: string;
  notes: string;
  signs: Sign[];
  photoCount: number;
  photos?: string[];
  officer?: {
    name: string;
    no?: string;
  };
  areaCode?: string | null;
  qrToken?: string;
  qrTokenRevoked?: boolean;
}

export interface UserSession {
  id: string;
  username: string;
  email: string;
  name: string;
  role: 'admin' | 'leader' | 'officer';
  officerNo?: string;
  avatar?: string;
}

export interface AreaItem {
  _id?: string;
  code: string;
  name?: string;
  suburbs: string[];
  poly?: [number, number][] | null;
  reportsCount?: number;
  streetsDone?: number;
  streetsTotal?: number;
  coveragePct?: number;
}

export interface ClientItem {
  _id?: string;
  name: string;
  suburbs: string[];
}

export interface StaffUser {
  _id: string;
  username: string;
  email: string;
  name: string;
  officerNo?: string;
  role: 'admin' | 'leader' | 'officer';
  isActive: boolean;
  avatar?: string;
  reportsCount?: number;
}

export type ThemeMode = 'light' | 'dark';

export type ScreenType = 'login' | 'form' | 'list' | 'done' | 'leader' | 'adminControl';
