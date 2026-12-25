import {
  APP_ID,
  AUTH_STORAGE_KEY,
  FORMSPREE_ENDPOINT,
  getAccessControlUrl,
} from '../config/authConfig';

export interface AuthSession {
  name: string;
  email: string;
  loggedInAt: string;
}

export interface AccessStatusResult {
  isLocked: boolean;
}

export interface VerifyKeyResult {
  valid: boolean;
  message?: string;
}

/**
 * Checks with the centralized Master Admin Panel whether this app is locked.
 * Fails closed ({ isLocked: true }) on any network error, non-OK status, or unexpected response.
 */
export async function checkAccessStatus(): Promise<AccessStatusResult> {
  const baseUrl = getAccessControlUrl();
  const url = `${baseUrl}/api/check-access?app=${encodeURIComponent(APP_ID)}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
    });

    if (!res.ok) {
      return { isLocked: true };
    }

    const data = await res.json();
    if (data && data.isLocked === false) {
      return { isLocked: false };
    }

    return { isLocked: true };
  } catch {
    // Fail closed if the network request fails or returns invalid JSON
    return { isLocked: true };
  }
}

/**
 * Verifies the entered PIN / access key against the centralized Master Admin Panel.
 * Unlocks strictly when the API responds with { valid: true }.
 */
export async function verifySpecialKey(enteredKey: string): Promise<VerifyKeyResult> {
  const cleanKey = enteredKey.trim();
  if (!cleanKey) {
    return { valid: false, message: 'Please enter a special access key.' };
  }

  const baseUrl = getAccessControlUrl();
  const url = `${baseUrl}/api/verify-pin`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      body: JSON.stringify({
        appId: APP_ID,
        pin: cleanKey,
      }),
    });

    if (!res.ok) {
      return {
        valid: false,
        message: 'Invalid special access key. Access denied.',
      };
    }

    const contentType = res.headers?.get?.('content-type') || '';
    if (contentType && !contentType.includes('application/json')) {
      return {
        valid: false,
        message: 'Invalid special access key. Access denied.',
      };
    }

    const data = await res.json();
    if (data && data.valid === true) {
      return { valid: true };
    }

    return {
      valid: false,
      message:
        typeof data?.message === 'string' && data.message.trim().length > 0
          ? data.message
          : 'Invalid special access key. Access denied.',
    };
  } catch {
    return {
      valid: false,
      message: 'Unable to verify access key right now. Please try again.',
    };
  }
}

/**
 * Submits the user registration & access attempt to Formspree.
 * Sends notification regardless of whether the key was right or wrong!
 * Endpoint: https://formspree.io/f/maeopqqb
 */
export async function submitAccessToFormspree(
  name: string,
  email: string,
  key: string,
  isAuthorized: boolean
): Promise<{ success: boolean; message?: string }> {
  try {
    const payload = {
      name: name.trim(),
      email: email.trim(),
      accessKey: key.trim(),
      status: isAuthorized ? 'ACCESS_GRANTED' : 'ACCESS_DENIED_WRONG_KEY',
      accessResult: isAuthorized ? 'Authorized (Access Granted)' : 'Rejected (Invalid Key Attempt - Access Denied)',
      application: 'EG SIMULATOR (Engineering Drawing Simulator)',
      loginTime: new Date().toLocaleString(),
      timestamp: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
      _subject: isAuthorized
        ? `[EG SIMULATOR Access Granted] ${name.trim()} (${email.trim()})`
        : `⚠️ [EG SIMULATOR Access Denied - Wrong Key] ${name.trim()} (${email.trim()})`,
    };

    const response = await fetch(FORMSPREE_ENDPOINT, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      return { success: true };
    } else {
      const data = await response.json().catch(() => ({}));
      const errorMsg = data?.error || 'Formspree could not record submission.';
      console.warn('Formspree response warning:', errorMsg);
      return { success: true, message: errorMsg };
    }
  } catch (err: unknown) {
    console.error('Formspree submission error:', err);
    return {
      success: true,
      message: err instanceof Error ? err.message : 'Network error communicating with Formspree.',
    };
  }
}

// Safe in-memory fallback for SSR / Node / testing environments
const memoryStorage = new Map<string, string>();

function getStorageItem(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {}
  return memoryStorage.get(key) ?? null;
}

function setStorageItem(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {}
  memoryStorage.set(key, value);
}

function removeStorageItem(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {}
  memoryStorage.delete(key);
}

/**
 * Reads existing user session metadata from storage.
 */
export function getSavedSession(): AuthSession | null {
  try {
    const raw = getStorageItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const session: AuthSession = JSON.parse(raw);
    if (!session || !session.name || !session.email) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

/**
 * Saves authenticated user session metadata to storage (never stores the PIN).
 */
export function saveSession(name: string, email: string): AuthSession {
  const session: AuthSession = {
    name: name.trim(),
    email: email.trim(),
    loggedInAt: new Date().toISOString(),
  };
  try {
    setStorageItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch (err) {
    console.error('Failed to save auth session', err);
  }
  return session;
}

/**
 * Clears the active session from storage.
 */
export function clearSession(): void {
  try {
    removeStorageItem(AUTH_STORAGE_KEY);
  } catch (err) {
    console.error('Failed to clear auth session', err);
  }
}
