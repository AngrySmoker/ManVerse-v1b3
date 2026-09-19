const DEFAULT_API_URL = 'http://localhost:3001';
const TOKEN_KEY = 'manverse_token';
const RUNTIME_TOKEN_KEY = '__manverse_token';
let runtimeApiUrl: string | null = null;

type RuntimeBridge = {
  apiUrl?: string;
  log?: (payload: { message: string; data: Record<string, unknown> | null }) => void;
};

type WindowWithManverse = Window & {
  manverse?: RuntimeBridge;
  __manverse_token?: string | null;
};

const isLocalHost = (host: string) =>
  host === 'localhost' || host === '127.0.0.1' || host === '::1';

const resolveApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL || DEFAULT_API_URL;
  if (typeof window === 'undefined') return envUrl;
  const runtimeWindow = window as WindowWithManverse;
  try {
    const parsed = new URL(envUrl);
    if (runtimeApiUrl) {
      return new URL(runtimeApiUrl).toString().replace(/\/$/, '');
    }
    const runtimeOverride = runtimeWindow.manverse?.apiUrl;
    if (typeof runtimeOverride === 'string' && runtimeOverride.trim()) {
      return new URL(runtimeOverride.trim()).toString().replace(/\/$/, '');
    }
    const isDesktopRuntime = Boolean(runtimeWindow.manverse);
    const runtimeHost = window.location.hostname;
    const isEnvLocal = isLocalHost(parsed.hostname);
    const isRuntimeLocal = isLocalHost(runtimeHost);

    if (isDesktopRuntime && runtimeHost) {
      parsed.hostname = runtimeHost;
      return parsed.toString().replace(/\/$/, '');
    }

    if (isEnvLocal && runtimeHost && !isRuntimeLocal) {
      parsed.hostname = runtimeHost;
      return parsed.toString().replace(/\/$/, '');
    }

    if (!isEnvLocal && isRuntimeLocal) {
      parsed.hostname = runtimeHost;
      return parsed.toString().replace(/\/$/, '');
    }
  } catch {
    // Ignore invalid URLs
  }
  return envUrl;
};

export const API_URL = resolveApiUrl();
export const getApiUrl = () => resolveApiUrl();
export function setRuntimeApiUrl(url: string | null): void {
  runtimeApiUrl = url ? url.trim() : null;
}

function logDesktop(message: string, data?: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  const bridge = (window as WindowWithManverse).manverse;
  if (bridge?.log) {
    bridge.log({ message, data: data ?? null });
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  const runtimeToken = (window as WindowWithManverse)[RUNTIME_TOKEN_KEY];
  if (typeof runtimeToken === 'string' && runtimeToken) return runtimeToken;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch (error) {
    logDesktop('auth.storage.read_failed', {
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  const runtimeWindow = window as WindowWithManverse;
  if (!token) {
    runtimeWindow[RUNTIME_TOKEN_KEY] = null;
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (error) {
      logDesktop('auth.storage.clear_failed', {
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }
  runtimeWindow[RUNTIME_TOKEN_KEY] = token;
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch (error) {
    logDesktop('auth.storage.write_failed', {
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (!options.skipAuth) {
    const token = getStoredToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${getApiUrl()}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    const message = payload?.error?.message || response.statusText || 'Request failed';
    const error = new Error(message) as Error & {
      status?: number;
      code?: string;
      details?: unknown;
    };
    error.status = response.status;
    error.code = payload?.error?.code;
    error.details = payload?.error?.details;
    throw error;
  }

  return payload.data as T;
}
