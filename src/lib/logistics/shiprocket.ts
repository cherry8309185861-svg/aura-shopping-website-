export function isShiprocketConfigured(): boolean {
  return Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD);
}

let cachedToken: { token: string; expiresAt: number } | null = null;

export async function getShiprocketToken(): Promise<string | null> {
  if (!isShiprocketConfigured()) return null;
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.token;
  }

  const res = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: process.env.SHIPROCKET_EMAIL,
      password: process.env.SHIPROCKET_PASSWORD,
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  if (!data?.token) return null;

  // Shiprocket tokens typically remain valid up to 10 days; refresh every 24h
  cachedToken = {
    token: data.token,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
  return data.token;
}

export async function fetchShiprocketTrackingByAwb(awbCode: string): Promise<{
  configured: boolean;
  success: boolean;
  carrierStatus?: string;
  activities?: Array<{ date: string; status: string; activity: string; location: string }>;
  error?: string;
}> {
  const token = await getShiprocketToken();
  if (!token) {
    return {
      configured: false,
      success: false,
      error: "Shiprocket credentials not configured; using local development tracking mode.",
    };
  }

  const res = await fetch(
    `https://apiv2.shiprocket.in/v1/external/courier/track/awb/${encodeURIComponent(awbCode)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!res.ok) {
    return {
      configured: true,
      success: false,
      error: `Shiprocket API returned ${res.status}`,
    };
  }

  const data = await res.json();
  const trackData = data?.tracking_data;
  return {
    configured: true,
    success: Boolean(trackData),
    carrierStatus: trackData?.shipment_track?.[0]?.current_status,
    activities: trackData?.shipment_track_activities || [],
  };
}

export function verifyShiprocketWebhookToken(headerToken: string | null): boolean {
  const expected = process.env.SHIPROCKET_WEBHOOK_TOKEN;
  if (!expected || !headerToken) return false;
  return headerToken === expected;
}
