/**
 * EG SIMULATOR - Authentication & Access Configuration
 *
 * Access control is centrally managed via the Master Admin Panel API:
 * - GET  {baseUrl}/api/check-access?app={APP_ID}  (cache: 'no-store')
 * - POST {baseUrl}/api/verify-pin                 ({ appId, pin })
 *
 * Optional environment variable overrides for the base URL:
 * NEXT_PUBLIC_ACCESS_CONTROL_URL / VITE_ACCESS_CONTROL_URL / ACCESS_CONTROL_URL
 */

// Centralized access control app identifier
export const APP_ID = 'eg-simulator';

// Default centralized access control base URL
export const DEFAULT_ACCESS_CONTROL_URL = 'https://project-admin-ashen.vercel.app';

// Formspree endpoint for tracking authorized & unauthorized attempts
export const FORMSPREE_ENDPOINT = 'https://formspree.io/f/maeopqqb';

// Local storage key
export const AUTH_STORAGE_KEY = 'eg_simulator_auth_session';

/**
 * Returns the centralized access control base URL (without trailing slashes).
 * Reads from NEXT_PUBLIC_ACCESS_CONTROL_URL / VITE_ACCESS_CONTROL_URL / ACCESS_CONTROL_URL
 * if available, falling back to https://project-admin-ashen.vercel.app.
 */
export function getAccessControlUrl(): string {
  const procEnv = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;

  const rawUrl =
    (typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.NEXT_PUBLIC_ACCESS_CONTROL_URL ||
        import.meta.env.VITE_ACCESS_CONTROL_URL ||
        import.meta.env.ACCESS_CONTROL_URL
      : undefined) ||
    procEnv?.NEXT_PUBLIC_ACCESS_CONTROL_URL ||
    procEnv?.VITE_ACCESS_CONTROL_URL ||
    procEnv?.ACCESS_CONTROL_URL ||
    DEFAULT_ACCESS_CONTROL_URL;

  return rawUrl.trim().replace(/\/+$/, '') || DEFAULT_ACCESS_CONTROL_URL;
}
