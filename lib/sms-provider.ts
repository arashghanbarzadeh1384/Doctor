import { env } from "@/lib/env";

type HttpResult = {
  success: boolean;
  externalId?: string;
  error?: string;
};

export type SmsPayload = {
  tenantId: string;
  recipient: string;
  message: string;
  metadata?: Record<string, unknown>;
  idempotencyKey: string;
};

export interface SmsAdapter {
  send(payload: SmsPayload): Promise<HttpResult>;
}

const requestTimeoutMs = 5000;

async function postJson(url: string, body: unknown) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal
    });
    const text = await response.text();
    if (!response.ok) {
      return { success: false, status: response.status, body: text };
    }
    return { success: true, status: response.status, body: text };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeMobile(number: string) {
  return number.replace(/[^0-9]/g, "");
}

export class KavenegarAdapter implements SmsAdapter {
  async send(payload: SmsPayload): Promise<HttpResult> {
    if (!env.KAVE_NEGAR_API_KEY) {
      return { success: false, error: "KAVE_NEGAR_API_KEY_MISSING" };
    }

    const normalized = normalizeMobile(payload.recipient);
    const url = `https://api.kavenegar.com/v1/${env.KAVE_NEGAR_API_KEY}/sms/send.json`;
    const body = {
      receptor: normalized,
      message: payload.message,
      sender: env.KAVE_NEGAR_TEMPLATE_ID || undefined
    };

    const response = await postJson(url, body);
    if (!response.success) {
      return { success: false, error: response.body || `HTTP_${response.status}` };
    }

    return { success: true, externalId: payload.idempotencyKey };
  }
}

export class FarazSmsAdapter implements SmsAdapter {
  async send(payload: SmsPayload): Promise<HttpResult> {
    if (!env.FARAZSMS_API_KEY) {
      return { success: false, error: "FARAZSMS_API_KEY_MISSING" };
    }

    const normalized = normalizeMobile(payload.recipient);
    const url = "https://rest.payamak-panel.com/api/send/sms";
    const response = await postJson(url, {
      apiKey: env.FARAZSMS_API_KEY,
      to: normalized,
      text: payload.message
    });

    if (!response.success) {
      return { success: false, error: response.body || `HTTP_${response.status}` };
    }

    return { success: true, externalId: payload.idempotencyKey };
  }
}

export function selectAdapter(provider: "kavenegar" | "farazsms") {
  return provider === "farazsms" ? new FarazSmsAdapter() : new KavenegarAdapter();
}

export function normalizeProvider(provider?: string) {
  if (provider === "farazsms") return "farazsms";
  return "kavenegar";
}
