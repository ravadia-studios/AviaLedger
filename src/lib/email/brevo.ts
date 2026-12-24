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
  notifyOnDrop: boolean;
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

export async function sendVerificationEmail(
  input: VerificationEmailInput
): Promise<VerificationEmailResult> {
  const apiKey = (process.env.BREVO_API_KEY ?? "").trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL ?? "").trim();
  if (!apiKey || !senderEmail) {
    return { ok: false, error: "missing_brevo_env" };
  }

  const origin = input.origin.trim().toUpperCase();
  const destination = input.destination.trim().toUpperCase();
  const departDate = input.departDate.trim();
  const rules: string[] = [];
  if (input.targetPriceInr !== null) {
    rules.push(`Target fare: ₹${input.targetPriceInr.toLocaleString("en-IN")}`);
  }
  if (input.notifyOnDrop) {
    rules.push("10%+ drop & new all-time low alerts");
  }
  const ruleSummary =
    rules.length > 0 ? rules.join(" · ") : "10%+ drop & new low alerts";

  const appBase = (
    process.env.NEXT_PUBLIC_APP_URL || "https://avialedger-zeta.vercel.app"
  ).replace(/\/+$/, "");
  const logoUrl = `${appBase}/images/avialedger-logo.png`;

  const subject = `Confirm your ${origin} -> ${destination} fare alert — AviaLedger`;
  const textContent = [
    `Confirm your ${origin} -> ${destination} fare alert`,
    `Depart: ${departDate}`,
    `Alerts: ${ruleSummary}`,
    "",
    `Confirm email alert: ${input.verifyUrl}`,
    "",
    "If you did not request this alert, ignore this email — you will not be subscribed.",
  ].join("\n");

  const safeOrigin = escapeHtml(origin);
  const safeDest = escapeHtml(destination);
  const safeDate = escapeHtml(departDate);
  const safeRules = escapeHtml(ruleSummary);
  const safeVerifyUrl = escapeHtml(input.verifyUrl);
  const safeLogoUrl = escapeHtml(logoUrl);

  const htmlContent = `
  <div style="background:#0D0A08;color:#F6F1E9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:28px;border-radius:16px;border:1px solid rgba(232,214,179,0.16);max-width:520px;">
    <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:14px;">
      <img src="${safeLogoUrl}" alt="AviaLedger" width="24" height="24" style="display:block;object-fit:contain;" />
      <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:#E6C999;font-weight:600;">AviaLedger</span>
    </div>
    <h2 style="margin:0 0 8px 0;font-size:21px;line-height:1.3;color:#F6F1E9;">Confirm your ${safeOrigin} &rarr; ${safeDest} fare alert</h2>
    <p style="margin:0 0 18px 0;font-size:13px;line-height:1.5;color:#A89C8E;">Depart ${safeDate} &middot; ${safeRules}</p>
    <a href="${safeVerifyUrl}" style="display:inline-block;background:linear-gradient(135deg,#F3E1BF 0%,#D4AE6A 100%);color:#140F0A;text-decoration:none;font-weight:600;font-size:13px;padding:11px 22px;border-radius:9999px;">Confirm Email Alert</a>
    <p style="margin:22px 0 0 0;padding-top:14px;border-top:1px solid rgba(232,214,179,0.12);font-size:11px;line-height:1.5;color:#74685C;">
      If you did not request this alert, ignore this email &mdash; you will not be subscribed.
    </p>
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
