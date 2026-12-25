// Vercel Serverless Function: /api/verify-access
// Proxies verification to the centralized Master Admin Panel /api/verify-pin endpoint.

const APP_ID = 'eg-simulator';
const DEFAULT_ACCESS_CONTROL_URL = 'https://project-admin-ashen.vercel.app';

function getAccessControlUrl(): string {
  const rawUrl =
    process.env.NEXT_PUBLIC_ACCESS_CONTROL_URL ||
    process.env.VITE_ACCESS_CONTROL_URL ||
    process.env.ACCESS_CONTROL_URL ||
    DEFAULT_ACCESS_CONTROL_URL;
  return rawUrl.trim().replace(/\/+$/, '') || DEFAULT_ACCESS_CONTROL_URL;
}

export default async function handler(req: any, res: any) {
  // Set CORS headers if needed
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Parse body safely whether parsed by Vercel or raw string
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {}
  }

  const rawPin = body?.pin ?? body?.key;
  if (!rawPin || typeof rawPin !== 'string' || !rawPin.trim()) {
    return res.status(400).json({ valid: false, message: 'Access key is required' });
  }

  try {
    const baseUrl = getAccessControlUrl();
    const response = await fetch(`${baseUrl}/api/verify-pin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      body: JSON.stringify({
        appId: APP_ID,
        pin: rawPin.trim(),
      }),
    });

    if (!response.ok) {
      return res.status(200).json({
        valid: false,
        message: 'Invalid special access key',
      });
    }

    const data = await response.json();
    const isValid = data?.valid === true;

    return res.status(200).json({
      valid: isValid,
      message: isValid ? 'Key verified successfully' : 'Invalid special access key',
    });
  } catch {
    return res.status(502).json({
      valid: false,
      message: 'Unable to verify access key right now',
    });
  }
}
