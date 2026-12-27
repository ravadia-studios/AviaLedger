import { getAirportCityName } from "@/lib/airports";
import {
  formatTimeWindowForEmail,
  normalizeTimeWindow,
  type TimeWindow,
} from "@/lib/flights";
import { formatNativePrice } from "@/lib/regions";
import { CONTACT_EMAIL } from "@/lib/site";

export function isBrevoConfigured(): boolean {
  const apiKey = (process.env.BREVO_API_KEY ?? "").trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL ?? "").trim();
  return apiKey.length > 0 && senderEmail.length > 0;
}

interface VerificationEmailInput {
  toEmail: string;
  origin: string;
  destination: string;
  departDate: string;
  targetPriceInr: number | null;
  targetPriceLocal?: number | null;
  currency?: string;
  notifyOnDrop: boolean;
  preferredTimeWindow?: TimeWindow;
  verifyUrl: string;
}

interface VerificationEmailResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

function scrubSecret(message: string, secret: string): string {
  if (!secret) return message;
  return message.split(secret).join("[REDACTED]");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatReadableDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate.trim();
  const parsed = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  if (Number.isNaN(parsed.getTime())) return isoDate.trim();
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatCityPairTitle(iata: string): string {
  const city = getAirportCityName(iata);
  return city && city.toUpperCase() !== iata.toUpperCase()
    ? `${city} (${iata})`
    : iata;
}

export async function sendVerificationEmail(
  input: VerificationEmailInput
): Promise<VerificationEmailResult> {
  const apiKey = (process.env.BREVO_API_KEY ?? "").trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL ?? "").trim();
  const replyToEmail =
    (process.env.BREVO_REPLY_TO_EMAIL ?? "").trim() || CONTACT_EMAIL;
  if (!apiKey || !senderEmail) {
    return { ok: false, error: "missing_brevo_env" };
  }

  const origin = input.origin.trim().toUpperCase();
  const destination = input.destination.trim().toUpperCase();
  const originCity = getAirportCityName(origin);
  const destCity = getAirportCityName(destination);
  const readableDate = formatReadableDate(input.departDate);
  const prefWindow = normalizeTimeWindow(input.preferredTimeWindow);
  const routeCurrency = String(input.currency ?? "INR").trim().toUpperCase() || "INR";
  const displayTarget =
    input.targetPriceLocal !== undefined && input.targetPriceLocal !== null
      ? input.targetPriceLocal
      : input.targetPriceInr;
  const rules: string[] = [];
  if (displayTarget !== null) {
    rules.push(`Target price: ${formatNativePrice(displayTarget, routeCurrency)}`);
  }
  if (prefWindow !== "ANY") {
    rules.push(`Preferred time: ${formatTimeWindowForEmail(prefWindow)}`);
  }
  if (input.notifyOnDrop) {
    rules.push("10%+ drops and lowest prices");
  }
  const ruleSummary =
    rules.length > 0 ? rules.join(" · ") : "10%+ drops and lowest prices";

  const appBase = (
    process.env.NEXT_PUBLIC_APP_URL || "https://avialedger.vercel.app"
  ).replace(/\/+$/, "");
  const logoUrl = `${appBase}/images/avialedger-logo.png`;
  const privacyUrl = `${appBase}/privacy`;

  const subject = `Confirm your flight alert: ${originCity} to ${destCity} (${readableDate})`;
  const textContent = [
    `Confirm your flight alert: ${originCity} (${origin}) to ${destCity} (${destination})`,
    `Travel date: ${readableDate}`,
    `Alerts: ${ruleSummary}`,
    "",
    `Confirm your alert: ${input.verifyUrl}`,
    "",
    "If you did not ask for this alert, ignore this email and you will not be subscribed.",
    `Privacy Policy: ${privacyUrl}`,
  ].join("\n");

  const safeRouteTitle = `${escapeHtml(formatCityPairTitle(origin))} &rarr; ${escapeHtml(formatCityPairTitle(destination))}`;
  const safeDate = escapeHtml(readableDate);
  const safeRules = escapeHtml(ruleSummary);
  const safeVerifyUrl = escapeHtml(input.verifyUrl);
  const safeLogoUrl = escapeHtml(logoUrl);
  const safePrivacyUrl = escapeHtml(privacyUrl);

  const htmlContent = `
  <div style="background:#0D0A08;color:#F6F1E9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:28px;border-radius:16px;border:1px solid rgba(232,214,179,0.16);max-width:520px;">
    <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:16px;">
      <img src="${safeLogoUrl}" alt="AviaLedger" width="26" height="26" style="display:block;object-fit:contain;" />
      <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:#E6C999;font-weight:600;">AviaLedger</span>
    </div>
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#E6C999;font-weight:600;">CONFIRM ALERT</div>
    <h2 style="margin:6px 0 6px 0;font-size:21px;line-height:1.3;color:#F6F1E9;">${safeRouteTitle}</h2>
    <p style="margin:0 0 18px 0;font-size:13px;line-height:1.5;color:#A89C8E;">${safeDate} &middot; ${safeRules}</p>
    <div style="background:#15100C;border:1px solid rgba(232,214,179,0.16);border-radius:12px;padding:16px;margin-bottom:20px;">
      <div style="font-size:13px;line-height:1.5;color:#F6F1E9;">Click below to turn on email alerts for this flight. We only email you when the fare drops or hits your target price.</div>
    </div>
    <a href="${safeVerifyUrl}" style="display:inline-block;background:linear-gradient(135deg,#F3E1BF 0%,#D4AE6A 100%);color:#140F0A;text-decoration:none;font-weight:600;font-size:13px;padding:11px 22px;border-radius:9999px;">Confirm Email Alert</a>
    <div style="margin-top:22px;padding-top:14px;border-top:1px solid rgba(232,214,179,0.12);font-size:11px;line-height:1.5;color:#74685C;">
      If you did not ask for this alert, ignore this email and you will not be subscribed.<br />
      <a href="${safePrivacyUrl}" style="color:#A89C8E;text-decoration:underline;">Privacy Policy</a>
    </div>
  </div>
  `.trim();

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "AviaLedger Alerts", email: senderEmail },
        replyTo: { name: "AviaLedger Support", email: replyToEmail },
        to: [{ email: input.toEmail }],
        subject,
        htmlContent,
        textContent,
      }),
      signal: AbortSignal.timeout(10000),
    });

    const rawText = await res.text();
    if (!res.ok) {
      return {
        ok: false,
        error: scrubSecret(`http_error:${res.status}`, apiKey),
      };
    }

    let messageId: string | undefined;
    try {
      const parsed = JSON.parse(rawText) as { messageId?: unknown };
      if (parsed && parsed.messageId) {
        messageId = String(parsed.messageId);
      }
    } catch {
      // ignore non-JSON body on 2xx
    }
    return { ok: true, messageId };
  } catch (err) {
    const name = err instanceof Error ? err.name : "FetchError";
    return { ok: false, error: scrubSecret(`req_error:${name}`, apiKey) };
  }
}

interface DeletionVerificationEmailInput {
  toEmail: string;
  confirmUrl: string;
}

export async function sendDeletionVerificationEmail(
  input: DeletionVerificationEmailInput
): Promise<VerificationEmailResult> {
  const apiKey = (process.env.BREVO_API_KEY ?? "").trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL ?? "").trim();
  const replyToEmail =
    (process.env.BREVO_REPLY_TO_EMAIL ?? "").trim() || CONTACT_EMAIL;
  if (!apiKey || !senderEmail) {
    return { ok: false, error: "missing_brevo_env" };
  }

  const appBase = (
    process.env.NEXT_PUBLIC_APP_URL || "https://avialedger.vercel.app"
  ).replace(/\/+$/, "");
  const logoUrl = `${appBase}/images/avialedger-logo.png`;
  const privacyUrl = `${appBase}/privacy`;

  const subject = "Confirm deleting your AviaLedger email data";
  const textContent = [
    "Confirm deleting your AviaLedger email data",
    "",
    "Someone asked to permanently delete all saved flight alerts and email history linked to this email address on AviaLedger.",
    "This link expires in 2 hours and can only be used once.",
    "",
    `Confirm permanent deletion: ${input.confirmUrl}`,
    "",
    "If you did not ask for this, ignore this email. Your alerts will stay unchanged.",
    `Privacy Policy: ${privacyUrl}`,
  ].join("\n");

  const safeConfirmUrl = escapeHtml(input.confirmUrl);
  const safeLogoUrl = escapeHtml(logoUrl);
  const safePrivacyUrl = escapeHtml(privacyUrl);

  const htmlContent = `
  <div style="background:#0D0A08;color:#F6F1E9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:28px;border-radius:16px;border:1px solid rgba(232,214,179,0.16);max-width:520px;">
    <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:16px;">
      <img src="${safeLogoUrl}" alt="AviaLedger" width="26" height="26" style="display:block;object-fit:contain;" />
      <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:#E6C999;font-weight:600;">AviaLedger</span>
    </div>
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#E6C999;font-weight:600;">DATA DELETION REQUEST</div>
    <h2 style="margin:6px 0 8px 0;font-size:21px;line-height:1.3;color:#F6F1E9;">Confirm deleting your email data</h2>
    <div style="background:#15100C;border:1px solid rgba(232,214,179,0.16);border-radius:12px;padding:16px;margin-bottom:20px;">
      <div style="font-size:13px;line-height:1.55;color:#F6F1E9;">Clicking the button below will permanently delete all saved flight price alerts and alert email history for this email address on AviaLedger. This cannot be undone.</div>
      <div style="font-size:11px;color:#A89C8E;margin-top:10px;">This link is valid for 2 hours and works once.</div>
    </div>
    <a href="${safeConfirmUrl}" style="display:inline-block;background:linear-gradient(135deg,#F3E1BF 0%,#D4AE6A 100%);color:#140F0A;text-decoration:none;font-weight:600;font-size:13px;padding:11px 22px;border-radius:9999px;">Confirm Permanent Deletion</a>
    <div style="margin-top:22px;padding-top:14px;border-top:1px solid rgba(232,214,179,0.12);font-size:11px;line-height:1.5;color:#74685C;">
      If you did not ask for this, ignore this email and nothing will be deleted.<br />
      <a href="${safePrivacyUrl}" style="color:#A89C8E;text-decoration:underline;">Privacy Policy</a>
    </div>
  </div>
  `.trim();

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "AviaLedger Privacy", email: senderEmail },
        replyTo: { name: "AviaLedger Support", email: replyToEmail },
        to: [{ email: input.toEmail }],
        subject,
        htmlContent,
        textContent,
      }),
      signal: AbortSignal.timeout(10000),
    });

    const rawText = await res.text();
    if (!res.ok) {
      return {
        ok: false,
        error: scrubSecret(`http_error:${res.status}`, apiKey),
      };
    }

    let messageId: string | undefined;
    try {
      const parsed = JSON.parse(rawText) as { messageId?: unknown };
      if (parsed && parsed.messageId) {
        messageId = String(parsed.messageId);
      }
    } catch {
      // ignore non-JSON body on 2xx
    }
    return { ok: true, messageId };
  } catch (err) {
    const name = err instanceof Error ? err.name : "FetchError";
    return { ok: false, error: scrubSecret(`req_error:${name}`, apiKey) };
  }
}
