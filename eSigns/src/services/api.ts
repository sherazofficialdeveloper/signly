import AsyncStorage from '@react-native-async-storage/async-storage';
import { ENV } from '../config/env';
import { AreaItem, ClientItem, SignReport, StaffUser, UserSession } from '../types';
import { StorageService } from './storage';

const TIMEOUT_MS = 15000;
const AUTH_TOKEN_KEY = '@signly_auth_token';
const AUTH_USER_KEY = '@signly_auth_user';

const fetchWithTimeout = async (url: string, options: RequestInit = {}): Promise<Response> => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), TIMEOUT_MS);

  // Retrieve auth token if available
  const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY).catch(() => null);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
};

export const ApiService = {
  async checkHealth(): Promise<boolean> {
    try {
      const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/health`);
      return res.ok;
    } catch {
      return false;
    }
  },

  async login(
    username: string,
    password: string
  ): Promise<{ success: boolean; user?: UserSession; message?: string }> {
    try {
      const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/auth/login`, {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        if (json.token) {
          await AsyncStorage.setItem(AUTH_TOKEN_KEY, json.token);
        }
        if (json.user) {
          await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(json.user));
        }
        return { success: true, user: json.user };
      }

      return {
        success: false,
        message: json.message || 'Invalid username or password',
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Could not connect to server. Please check your connection.',
      };
    }
  },

  async logout(): Promise<void> {
    try {
      await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
      await AsyncStorage.removeItem(AUTH_USER_KEY);
    } catch (e) {
      console.warn('Logout error:', e);
    }
  },

  async forgotPassword(
    identifier: string
  ): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || 'Could not process password reset request');
    }
    return json;
  },

  async verifyResetCode(
    identifier: string,
    token: string
  ): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/auth/verify-reset-code`, {
      method: 'POST',
      body: JSON.stringify({ identifier, token }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || 'Invalid or expired reset code');
    }
    return json;
  },

  async resetPassword(
    identifier: string,
    token: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ identifier, token, newPassword }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.message || 'Could not reset password');
    }
    return json;
  },

  async getCurrentUser(): Promise<UserSession | null> {
    try {
      const data = await AsyncStorage.getItem(AUTH_USER_KEY);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Get current user error:', e);
    }
    return null;
  },

  async getReports(params?: {
    fromDate?: string;
    toDate?: string;
    suburb?: string;
    condition?: string;
  }): Promise<{ reports: SignReport[]; fromServer: boolean }> {
    try {
      const query = new URLSearchParams();
      if (params?.fromDate) query.append('fromDate', params.fromDate);
      if (params?.toDate) query.append('toDate', params.toDate);
      if (params?.suburb) query.append('suburb', params.suburb);
      if (params?.condition) query.append('condition', params.condition);

      const qs = query.toString();
      const url = `${ENV.API_BASE_URL}/reports${qs ? `?${qs}` : ''}`;
      const res = await fetchWithTimeout(url);

      if (res.ok) {
        const json = await res.json();
        const serverReports: SignReport[] = json.data || [];
        // Save to offline storage cache
        await StorageService.saveLocalReports(serverReports);
        return { reports: serverReports, fromServer: true };
      }
    } catch (err) {
      console.warn('Backend unavailable, falling back to local storage:', err);
    }

    // Fallback to local storage
    let local = await StorageService.getLocalReports();
    if (params?.fromDate) {
      local = local.filter((r) =>
        r.submitted ? r.submitted.slice(0, 10) >= params.fromDate! : true
      );
    }
    if (params?.toDate) {
      local = local.filter((r) =>
        r.submitted ? r.submitted.slice(0, 10) <= params.toDate! : true
      );
    }
    if (params?.suburb && params.suburb !== 'All suburbs') {
      local = local.filter(
        (r) => r.suburb && r.suburb.toLowerCase() === params.suburb!.toLowerCase()
      );
    }
    if (params?.condition && params.condition !== 'All conditions') {
      local = local.filter((r) =>
        r.signs?.some((s) => s.conds?.some((c) => c.rule === params.condition))
      );
    }
    return { reports: local, fromServer: false };
  },

  getReportQrUrl(report: SignReport): string {
    const origin = ENV.API_BASE_URL.replace(/\/api\/?$/, '');
    if (report.qrToken) {
      return `${origin}/r/${report.qrToken}`;
    }
    return `${origin}/r/unavailable`;
  },

  async getReportByRef(ref: string): Promise<SignReport | null> {
    try {
      const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/reports/${encodeURIComponent(ref)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          await StorageService.upsertLocalReport(json.data);
          return json.data as SignReport;
        }
      }
    } catch (err) {
      console.warn('Failed to fetch report by ref:', err);
    }
    return null;
  },

  async revokeReportQr(
    ref: string,
    revokeOnly = true
  ): Promise<{ success: boolean; qrToken?: string; qrTokenRevoked?: boolean; message?: string }> {
    try {
      const res = await fetchWithTimeout(
        `${ENV.API_BASE_URL}/reports/${encodeURIComponent(ref)}/qr-revoke`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ revokeOnly }),
        }
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        return {
          success: true,
          qrToken: json.data?.qrToken,
          qrTokenRevoked: json.data?.qrTokenRevoked,
        };
      }
      return { success: false, message: json?.message || 'Failed to update QR access' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Network error' };
    }
  },

  async saveReport(
    report: SignReport
  ): Promise<{ success: boolean; fromServer: boolean; data?: SignReport }> {
    // Always store locally first so data is never lost
    await StorageService.upsertLocalReport(report);

    try {
      const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
      });

      if (res.ok) {
        const json = await res.json().catch(() => null);
        const serverReport = json?.data as SignReport | undefined;
        if (serverReport) {
          await StorageService.upsertLocalReport({ ...report, ...serverReport });
        }
        return { success: true, fromServer: true, data: serverReport };
      }
    } catch (err) {
      console.warn('Backend save failed, saved to local offline storage:', err);
    }

    return { success: true, fromServer: false };
  },

  async updateReport(
    ref: string,
    report: SignReport
  ): Promise<{ success: boolean; fromServer: boolean; data?: SignReport }> {
    await StorageService.upsertLocalReport(report);

    try {
      const res = await fetchWithTimeout(
        `${ENV.API_BASE_URL}/reports/${encodeURIComponent(ref)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(report),
        }
      );

      if (res.ok) {
        const json = await res.json().catch(() => null);
        const serverReport = json?.data as SignReport | undefined;
        if (serverReport) {
          await StorageService.upsertLocalReport({ ...report, ...serverReport });
        }
        return { success: true, fromServer: true, data: serverReport };
      }
    } catch (err) {
      console.warn('Backend update failed, saved to local offline storage:', err);
    }

    return { success: true, fromServer: false };
  },

  async getStoredToken(): Promise<string | null> {
    return AsyncStorage.getItem(AUTH_TOKEN_KEY).catch(() => null);
  },

  async uploadAttachment(
    fileUri: string,
    fileName: string,
    mimeType: string,
    reportRef?: string
  ): Promise<{ success: boolean; url?: string; key?: string }> {
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY).catch(() => null);
      const formData = new FormData();
      formData.append('file', {
        uri: fileUri,
        type: mimeType || 'image/jpeg',
        name: fileName || 'photo.jpg',
      } as any);

      if (reportRef) {
        formData.append('reportRef', reportRef);
      }
      formData.append('category', 'sign_photo');

      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (res.ok) {
        const json = await res.json();
        return { success: true, url: json.attachment?.url, key: json.attachment?.key };
      }
    } catch (err) {
      console.warn('Attachment upload failed or offline:', err);
    }
    return { success: false };
  },

  async getDashboardStats(): Promise<any> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/reports/dashboard/stats`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to load stats');
    return json;
  },

  async deleteReport(ref: string): Promise<{ success: boolean; message?: string }> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/reports/${encodeURIComponent(ref)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to delete report');
    return json;
  },

  async importReports(reports: any[], officerNo?: string): Promise<any> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/reports/batch/import`, {
      method: 'POST',
      body: JSON.stringify({ reports, officerNo }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Import failed');
    return json;
  },

  async exportReportsCsv(params?: {
    fromDate?: string;
    toDate?: string;
    suburb?: string;
    condition?: string;
  }): Promise<string> {
    const query = new URLSearchParams();
    if (params?.fromDate) query.append('fromDate', params.fromDate);
    if (params?.toDate) query.append('toDate', params.toDate);
    if (params?.suburb) query.append('suburb', params.suburb);
    if (params?.condition) query.append('condition', params.condition);
    const qs = query.toString();
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/reports/export/csv${qs ? `?${qs}` : ''}`);
    if (!res.ok) throw new Error('Failed to export CSV');
    return res.text();
  },

  async getAreas(): Promise<AreaItem[]> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/areas`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to load areas');
    return json.data || [];
  },

  async createArea(area: {
    code: string;
    name?: string;
    suburbs: string[];
    poly?: [number, number][] | null;
  }): Promise<AreaItem> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/areas`, {
      method: 'POST',
      body: JSON.stringify(area),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to save area');
    return json.data;
  },

  async updateArea(
    code: string,
    area: {
      name?: string;
      suburbs?: string[];
      poly?: [number, number][] | null;
    }
  ): Promise<AreaItem> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/areas/${encodeURIComponent(code)}`, {
      method: 'PUT',
      body: JSON.stringify(area),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to update area');
    return json.data;
  },

  async deleteArea(code: string): Promise<void> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/areas/${encodeURIComponent(code)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to delete area');
  },

  async getClients(): Promise<ClientItem[]> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/clients`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to load clients');
    return json.data || [];
  },

  async createClient(client: { name: string; suburbs: string[] }): Promise<ClientItem> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/clients`, {
      method: 'POST',
      body: JSON.stringify(client),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to save client');
    return json.data;
  },

  async deleteClient(idOrName: string): Promise<void> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/clients/${encodeURIComponent(idOrName)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to delete client');
  },

  async getUsers(): Promise<StaffUser[]> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/users`);
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to load users');
    return json.data || [];
  },

  async createUser(user: {
    name: string;
    username: string;
    password: string;
    email?: string;
    officerNo?: string;
    role: 'admin' | 'leader' | 'officer';
  }): Promise<StaffUser> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/users`, {
      method: 'POST',
      body: JSON.stringify(user),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to create account');
    return json.data;
  },

  async updateUser(
    id: string,
    data: Partial<{ name: string; officerNo: string; password: string; role: string; isActive: boolean }>
  ): Promise<StaffUser> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to update account');
    return json.data;
  },

  async deleteUser(id: string): Promise<void> {
    const res = await fetchWithTimeout(`${ENV.API_BASE_URL}/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to delete account');
  },
};
