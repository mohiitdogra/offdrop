import type {
  AuthResponse,
  HandleCheckResponse,
  SendOtpResponse,
  TransferDto,
  UserDto,
} from '../types/api';

const rawBaseUrl = import.meta.env.VITE_API_URL?.trim();
// Strip trailing slashes and any accidental /api suffix since all endpoint paths start with /api/...
const BASE_URL = (rawBaseUrl ? rawBaseUrl : 'https://localhost:7046')
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');
const TOKEN_KEY = 'offdrop_token';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStorage.get();
  const headers = new Headers(init.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.message) message = errBody.message;
    } catch {
      // Ignore non-JSON error bodies
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  auth: {
    checkHandle: (handle: string) =>
      request<HandleCheckResponse>(`/api/auth/check-handle/${encodeURIComponent(handle)}`),
    sendOtp: (payload: { email: string; handle: string; displayName?: string }) =>
      request<SendOtpResponse>('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    register: (payload: {
      email: string;
      password: string;
      handle: string;
      displayName: string;
      otp: string;
    }) =>
      request<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      request<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    forgotPassword: (payload: { email: string }) =>
      request<SendOtpResponse>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    resetPassword: (payload: { email: string; otp: string; newPassword: string }) =>
      request<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    me: () => request<UserDto>('/api/auth/me'),
  },

  transfers: {
    create: (
      recipientHandle: string,
      note: string,
      files: File[],
      title?: string,
      description?: string
    ) => {
      const form = new FormData();
      form.append('recipientHandle', recipientHandle);
      if (title?.trim()) form.append('title', title.trim());
      if (description?.trim()) form.append('description', description.trim());
      if (note.trim()) form.append('note', note.trim());
      files.forEach((f) => form.append('files', f));

      return request<TransferDto>('/api/transfers', {
        method: 'POST',
        body: form,
      });
    },
    inbox: () => request<TransferDto[]>('/api/transfers/inbox'),
    sent: () => request<TransferDto[]>('/api/transfers/sent'),
    approve: (id: string) =>
      request<TransferDto>(`/api/transfers/${id}/approve`, { method: 'POST' }),
    reject: (id: string) =>
      request<{ message: string }>(`/api/transfers/${id}/reject`, { method: 'POST' }),
    cancel: (id: string) =>
      request<{ message: string }>(`/api/transfers/${id}/cancel`, { method: 'POST' }),
    deleteFiles: (id: string, fileIds: string[]) =>
      request<TransferDto>(`/api/transfers/${id}/files/delete`, {
        method: 'POST',
        body: JSON.stringify({ fileIds }),
      }),
    deleteBundles: (transferIds: string[]) =>
      request<{ deletedCount: number; message: string }>('/api/transfers/delete', {
        method: 'POST',
        body: JSON.stringify({ transferIds }),
      }),
    deleteSentHistory: (transferIds: string[]) =>
      request<{ deletedCount: number; message: string }>('/api/transfers/sent/delete', {
        method: 'POST',
        body: JSON.stringify({ transferIds }),
      }),
    downloadFile: async (transferId: string, fileId: string, fallbackName: string) => {
      const token = tokenStorage.get();
      const res = await fetch(
        `${BASE_URL}/api/transfers/${transferId}/files/${fileId}/download`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      if (!res.ok) {
        let message = `Download failed (${res.status})`;
        try {
          const err = await res.json();
          if (err?.message) message = err.message;
        } catch {
          // Ignore
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fallbackName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
  },
};