import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import {
  APP_ID,
  DEFAULT_ACCESS_CONTROL_URL,
  getAccessControlUrl,
} from '../src/config/authConfig';
import {
  checkAccessStatus,
  clearSession,
  getSavedSession,
  saveSession,
  verifySpecialKey,
} from '../src/services/authService';
import { useAuthStore } from '../src/state/useAuthStore';

describe('EG SIMULATOR Centralized Authentication & Access Gate', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearSession();
    useAuthStore.getState().logout();
    vi.stubEnv('NEXT_PUBLIC_ACCESS_CONTROL_URL', '');
    vi.stubEnv('VITE_ACCESS_CONTROL_URL', '');
    vi.stubEnv('ACCESS_CONTROL_URL', '');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('uses default access control URL when env vars are not set', () => {
    expect(APP_ID).toBe('eg-simulator');
    expect(getAccessControlUrl()).toBe(DEFAULT_ACCESS_CONTROL_URL);
  });

  it('reads base URL from ACCESS_CONTROL_URL / VITE_ACCESS_CONTROL_URL / NEXT_PUBLIC_ACCESS_CONTROL_URL', () => {
    vi.stubEnv('ACCESS_CONTROL_URL', 'https://custom-access.example.com/');
    expect(getAccessControlUrl()).toBe('https://custom-access.example.com');

    vi.stubEnv('VITE_ACCESS_CONTROL_URL', 'https://vite-access.example.com///');
    expect(getAccessControlUrl()).toBe('https://vite-access.example.com');

    vi.stubEnv('NEXT_PUBLIC_ACCESS_CONTROL_URL', 'https://next-access.example.com/');
    expect(getAccessControlUrl()).toBe('https://next-access.example.com');
  });

  it('checkAccessStatus returns isLocked: false when API responds { isLocked: false }', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ isLocked: false }),
    });
    globalThis.fetch = fetchMock as any;

    const status = await checkAccessStatus();
    expect(status).toEqual({ isLocked: false });
    expect(fetchMock).toHaveBeenCalledWith(
      `${DEFAULT_ACCESS_CONTROL_URL}/api/check-access?app=${encodeURIComponent(APP_ID)}`,
      expect.objectContaining({ cache: 'no-store' })
    );
  });

  it('checkAccessStatus returns isLocked: true when API responds { isLocked: true } or fails', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ isLocked: true }),
    }) as any;
    expect(await checkAccessStatus()).toEqual({ isLocked: true });

    // Network failure -> fail closed
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network down')) as any;
    expect(await checkAccessStatus()).toEqual({ isLocked: true });

    // Non-OK status -> fail closed
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ isLocked: false }),
    }) as any;
    expect(await checkAccessStatus()).toEqual({ isLocked: true });

    // Unexpected payload -> fail closed
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    }) as any;
    expect(await checkAccessStatus()).toEqual({ isLocked: true });
  });

  it('useAuthStore.checkAccess bypasses PIN screen when unlocked and locks when locked/failing', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ isLocked: false }),
    }) as any;

    await useAuthStore.getState().checkAccess();
    expect(useAuthStore.getState().isCheckingAccess).toBe(false);
    expect(useAuthStore.getState().isLocked).toBe(false);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);

    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Offline')) as any;
    await useAuthStore.getState().checkAccess();
    expect(useAuthStore.getState().isCheckingAccess).toBe(false);
    expect(useAuthStore.getState().isLocked).toBe(true);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('rejects empty or whitespace-only keys without calling the network', async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as any;

    const result1 = await verifySpecialKey('');
    expect(result1.valid).toBe(false);

    const result2 = await verifySpecialKey('   ');
    expect(result2.valid).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('verifies entered PIN via POST /api/verify-pin with { appId, pin }', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ valid: true }),
    });
    globalThis.fetch = fetchMock as any;

    const result = await verifySpecialKey('  123456  ');
    expect(result.valid).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      `${DEFAULT_ACCESS_CONTROL_URL}/api/verify-pin`,
      expect.objectContaining({
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: APP_ID, pin: '123456' }),
      })
    );
  });

  it('strictly rejects when /api/verify-pin returns { valid: false }, non-OK, or fails', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ valid: false }),
    }) as any;
    const wrong = await verifySpecialKey('INCORRECT_KEY_12345');
    expect(wrong.valid).toBe(false);
    expect(wrong.message).toContain('Invalid');

    // Non-OK status
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ valid: true }),
    }) as any;
    expect((await verifySpecialKey('1234')).valid).toBe(false);

    // Network failure -> fail closed
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error')) as any;
    expect((await verifySpecialKey('1234')).valid).toBe(false);

    // Truthy non-boolean valid value -> fail closed
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ valid: 'true' }),
    }) as any;
    expect((await verifySpecialKey('1234')).valid).toBe(false);
  });

  it('saves and restores authenticated session metadata without storing the PIN', () => {
    saveSession('Alice Walker', 'alice@test.edu');

    const session = getSavedSession();
    expect(session).not.toBeNull();
    expect(session?.name).toBe('Alice Walker');
    expect(session?.email).toBe('alice@test.edu');
    expect((session as any)?.keyHash).toBeUndefined();
  });

  it('clears session on logout', () => {
    saveSession('Bob Smith', 'bob@test.edu');
    expect(getSavedSession()).not.toBeNull();

    clearSession();
    expect(getSavedSession()).toBeNull();
  });

  it('sends notification even with WRONG access key but strictly denies access to project', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('/api/verify-pin')) {
        return {
          ok: true,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ valid: false }),
        };
      }
      return {
        ok: true,
        json: async () => ({}),
      };
    });
    globalThis.fetch = fetchMock as any;

    const loginRes = await useAuthStore.getState().login('Intruder Joe', 'joe@example.com', 'WRONG-KEY');

    expect(loginRes.success).toBe(false);
    expect(loginRes.error).toContain('Invalid special access key');
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();

    const formspreeCall = fetchMock.mock.calls.find((c) => String(c[0]).includes('formspree.io'));
    expect(formspreeCall).toBeDefined();
    const payload = JSON.parse(String(formspreeCall?.[1]?.body || '{}'));
    expect(payload.name).toBe('Intruder Joe');
    expect(payload.email).toBe('joe@example.com');
    expect(payload.accessKey).toBe('WRONG-KEY');
    expect(payload.status).toBe('ACCESS_DENIED_WRONG_KEY');
  });

  it('sends notification and GRANTS access when /api/verify-pin returns { valid: true }', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('/api/verify-pin')) {
        return {
          ok: true,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ valid: true }),
        };
      }
      return {
        ok: true,
        json: async () => ({}),
      };
    });
    globalThis.fetch = fetchMock as any;

    const loginRes = await useAuthStore.getState().login('Student Rahul', 'rahul@college.edu', '9999');

    expect(loginRes.success).toBe(true);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.name).toBe('Student Rahul');

    const formspreeCall = fetchMock.mock.calls.find((c) => String(c[0]).includes('formspree.io'));
    expect(formspreeCall).toBeDefined();
    const payload = JSON.parse(String(formspreeCall?.[1]?.body || '{}'));
    expect(payload.status).toBe('ACCESS_GRANTED');
  });
});
