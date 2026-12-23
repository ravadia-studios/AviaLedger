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

  const htmlContent = `
  <div style="background:#0B0D12;color:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:24px;border-radius:12px;border:1px solid #27272A;max-width:520px;">
    <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#38BDF8;font-weight:600;">Email Verification</div>
    <h2 style="margin:6px 0 6px 0;font-size:20px;color:#FFFFFF;">Confirm your ${origin} &rarr; ${destination} fare alert</h2>
    <p style="margin:0 0 14px 0;font-size:13px;color:#A1A1AA;">Depart ${departDate} &middot; ${ruleSummary}</p>
    <a href="${input.verifyUrl}" style="display:inline-block;background:#00B8EE;color:#05070A;text-decoration:none;font-weight:600;font-size:13px;padding:10px 18px;border-radius:8px;">Confirm Email Alert</a>
    <p style="margin:18px 0 0 0;padding-top:12px;border-top:1px solid #27272A;font-size:11px;line-height:1.5;color:#71717A;">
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
