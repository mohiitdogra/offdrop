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
const CHUNK_UPLOAD_THRESHOLD_BYTES = 5 * 1024 * 1024;
const DEFAULT_CHUNK_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_CHUNK_RETRIES = 2;

export interface UploadProgressInfo {
  phase: 'preparing' | 'uploading' | 'finalizing';
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  bytesPerSecond: number | null;
  estimatedSecondsRemaining: number | null;
}

export interface CreateTransferOptions {
  signal?: AbortSignal;
  onProgress?: (progress: UploadProgressInfo) => void;
}

interface InitUploadResponse {
  uploadId: string;
  chunkSizeBytes: number;
}

class UploadRequestError extends Error {
  readonly status: number;
  readonly retryable: boolean;

  constructor(status: number, message: string, retryable = false) {
    super(message);
    this.status = status;
    this.retryable = retryable;
  }
}

function createAbortError(): DOMException {
  return new DOMException('Upload cancelled.', 'AbortError');
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function createProgressTracker(
  totalBytes: number,
  onProgress?: (progress: UploadProgressInfo) => void
) {
  let startedAt = 0;
  let lastSampleAt = 0;
  let lastSampleBytes = 0;
  let highWaterBytes = 0;
  let smoothedBps: number | null = null;

  const emit = (phase: UploadProgressInfo['phase'], rawLoadedBytes: number) => {
    if (!onProgress) return;

    const clampedLoaded = Math.max(0, Math.min(totalBytes, rawLoadedBytes));
    const displayLoaded = phase === 'uploading' ? Math.max(highWaterBytes, clampedLoaded) : clampedLoaded;
    if (phase === 'uploading') {
      highWaterBytes = displayLoaded;
    }

    const now = performance.now();
    if (phase === 'uploading' && displayLoaded > 0) {
      if (startedAt === 0) {
        startedAt = now;
        lastSampleAt = now;
        lastSampleBytes = displayLoaded;
      } else {
        const dtSec = (now - lastSampleAt) / 1000;
        const deltaBytes = displayLoaded - lastSampleBytes;
        if (dtSec >= 0.35 && deltaBytes >= 0) {
          const instantBps = deltaBytes / dtSec;
          const overallBps = displayLoaded / Math.max(0.1, (now - startedAt) / 1000);
          const sampleBps = instantBps > 0 ? instantBps * 0.7 + overallBps * 0.3 : overallBps;
          smoothedBps = smoothedBps === null ? sampleBps : smoothedBps * 0.65 + sampleBps * 0.35;
          lastSampleAt = now;
          lastSampleBytes = displayLoaded;
        } else if (smoothedBps === null && (now - startedAt) / 1000 >= 0.6) {
          smoothedBps = displayLoaded / ((now - startedAt) / 1000);
        }
      }
    }

    const percent =
      totalBytes > 0 ? Math.min(100, Math.round((displayLoaded / totalBytes) * 100)) : 0;
    const remainingBytes = Math.max(0, totalBytes - displayLoaded);
    const estimatedSecondsRemaining =
      phase === 'uploading' && smoothedBps && smoothedBps > 0
        ? Math.max(1, Math.ceil(remainingBytes / smoothedBps))
        : null;

    onProgress({
      phase,
      loadedBytes: displayLoaded,
      totalBytes,
      percent,
      bytesPerSecond: phase === 'uploading' ? smoothedBps : null,
      estimatedSecondsRemaining,
    });
  };

  return { emit };
}

function sendXhr<T>(
  method: string,
  path: string,
  body: Document | XMLHttpRequestBodyInit,
  extraHeaders: Record<string, string> = {},
  signal?: AbortSignal,
  onUploadProgress?: (loadedBytes: number, totalBytes: number) => void,
  onUploadComplete?: () => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open(method, `${BASE_URL}${path}`, true);

    const token = tokenStorage.get();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    for (const [k, v] of Object.entries(extraHeaders)) {
      xhr.setRequestHeader(k, v);
    }

    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      cleanup();
      xhr.abort();
      reject(createAbortError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onUploadProgress) {
        onUploadProgress(e.loaded, e.total);
      }
    };

    xhr.upload.onload = () => {
      onUploadComplete?.();
    };

    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        if (xhr.status === 204 || !xhr.responseText) {
          resolve(undefined as T);
          return;
        }
        try {
          resolve(JSON.parse(xhr.responseText) as T);
        } catch {
          reject(new UploadRequestError(xhr.status, 'Invalid server response.'));
        }
        return;
      }

      let message = `Upload failed (${xhr.status})`;
      try {
        const errBody = JSON.parse(xhr.responseText);
        if (errBody?.message) message = errBody.message;
      } catch {
        // Ignore non-JSON error bodies
      }

      const retryable = xhr.status === 502 || xhr.status === 503 || xhr.status === 504;
      reject(new UploadRequestError(xhr.status, message, retryable));
    };

    xhr.onerror = () => {
      cleanup();
      reject(
        new UploadRequestError(
          0,
          'Network error while uploading. Please check your connection and try again.',
          true
        )
      );
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(new UploadRequestError(0, 'Upload request timed out.', true));
    };

    xhr.onabort = () => {
      cleanup();
      reject(createAbortError());
    };

    xhr.send(body);
  });
}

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
    create: async (
      recipientHandle: string,
      note: string,
      files: File[],
      title?: string,
      description?: string,
      options?: CreateTransferOptions
    ): Promise<TransferDto> => {
      const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
      const tracker = createProgressTracker(totalBytes, options?.onProgress);
      const signal = options?.signal;

      if (totalBytes <= CHUNK_UPLOAD_THRESHOLD_BYTES) {
        const form = new FormData();
        form.append('recipientHandle', recipientHandle);
        if (title?.trim()) form.append('title', title.trim());
        if (description?.trim()) form.append('description', description.trim());
        if (note.trim()) form.append('note', note.trim());
        files.forEach((f) => form.append('files', f));

        tracker.emit('uploading', 0);
        return sendXhr<TransferDto>(
          'POST',
          '/api/transfers',
          form,
          {},
          signal,
          (loaded, total) => {
            const scaled = total > 0 ? Math.round((loaded / total) * totalBytes) : loaded;
            tracker.emit('uploading', scaled);
          },
          () => tracker.emit('finalizing', totalBytes)
        );
      }

      tracker.emit('preparing', 0);
      const initRes = await request<InitUploadResponse>('/api/transfers/uploads/init', {
        method: 'POST',
        signal,
        body: JSON.stringify({
          recipientHandle,
          title: title?.trim() || null,
          description: description?.trim() || null,
          note: note.trim() || null,
          files: files.map((f) => ({
            fileName: f.name,
            contentType: f.type || 'application/octet-stream',
            fileSizeBytes: f.size,
          })),
        }),
      });

      const chunkSize = Math.max(
        1024 * 1024,
        Math.min(DEFAULT_CHUNK_SIZE_BYTES, initRes.chunkSizeBytes || DEFAULT_CHUNK_SIZE_BYTES)
      );
      let completedBytes = 0;
      let completed = false;

      try {
        tracker.emit('uploading', 0);

        for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
          const file = files[fileIndex];
          let offset = 0;

          while (offset < file.size) {
            if (signal?.aborted) {
              throw createAbortError();
            }

            const end = Math.min(file.size, offset + chunkSize);
            const chunkBlob = file.slice(offset, end);
            const chunkPath = `/api/transfers/uploads/${initRes.uploadId}/chunk?fileIndex=${fileIndex}&offset=${offset}`;

            let attempt = 0;
            while (true) {
              try {
                await sendXhr(
                  'POST',
                  chunkPath,
                  chunkBlob,
                  { 'Content-Type': 'application/octet-stream' },
                  signal,
                  (chunkLoaded) => {
                    tracker.emit(
                      'uploading',
                      completedBytes + Math.min(chunkLoaded, chunkBlob.size)
                    );
                  }
                );
                break;
              } catch (err) {
                const retryable = err instanceof UploadRequestError && err.retryable;
                if (!retryable || attempt >= MAX_CHUNK_RETRIES || signal?.aborted) {
                  throw err;
                }
                attempt++;
                await sleep(attempt === 1 ? 600 : 1500, signal);
              }
            }

            completedBytes += chunkBlob.size;
            tracker.emit('uploading', completedBytes);
            offset = end;
          }
        }

        tracker.emit('finalizing', totalBytes);
        const created = await request<TransferDto>(
          `/api/transfers/uploads/${initRes.uploadId}/complete`,
          { method: 'POST', signal }
        );
        completed = true;
        return created;
      } finally {
        if (!completed) {
          request(`/api/transfers/uploads/${initRes.uploadId}/cancel`, {
            method: 'POST',
          }).catch(() => {
            // Best-effort staging cleanup
          });
        }
      }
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