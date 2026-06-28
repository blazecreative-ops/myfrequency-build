// Resend email service — cinematic notifications for followers.
//
// In dev mode (no RESEND_API_KEY), emails are logged to the console instead of
// being sent. The three templates share a dark cinematic look:
//   - Background #1a1613 (the brand "base" warm-black)
//   - Anton display headings (matches the on-site font-display tokens)
//   - Gold CTA buttons (#e8a23d — the brand --gold)
//
// Each template returns the HTML string + subject; sendEmail wraps the actual
// delivery (Resend fetch or console.log fallback).

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM_ADDRESS = process.env.EMAIL_FROM ?? "My Frequency <hello@myfrequency.app>";
const APP_URL = process.env.NEXTAUTH_URL ?? "http://localhost:3000";

const isConfigured = !!RESEND_API_KEY;

type EmailTemplate = { subject: string; html: string };

// ── Shared layout pieces ────────────────────────────────────────────────
function emailShell(heading: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <link href="https://fonts.googleapis.com/css2?family=Anton&display=swap" rel="stylesheet" />
  </head>
  <body style="margin:0;padding:0;background:#1a1613;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#1a1613;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#221c18;border:1px solid rgba(239,231,216,0.13);border-radius:8px;overflow:hidden;">
            <tr>
              <td style="padding:40px 40px 16px 40px;">
                <p style="margin:0 0 8px 0;font-family:'Space Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#7d7264;">My Frequency</p>
                <h1 style="margin:0;font-family:'Anton','Impact',sans-serif;font-size:38px;line-height:1;letter-spacing:0.02em;text-transform:uppercase;color:#efe7d8;">${heading}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 40px 32px 40px;color:#b0a290;font-size:15px;line-height:1.6;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px 40px 40px;">
                <p style="margin:12px 0 0 0;font-family:'Space Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#7d7264;">— The My Frequency team</p>
              </td>
            </tr>
          </table>
          <p style="margin:24px 0 0 0;font-family:'Space Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#7d7264;">You're receiving this because you follow this artist.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function ctaButton(label: string, href: string): string {
  return `<a href="${href}" style="display:inline-block;background:#e8a23d;color:#1a1613;font-weight:600;font-size:15px;text-decoration:none;border-radius:6px;padding:14px 26px;">${label}</a>`;
}

// ── Templates ───────────────────────────────────────────────────────────
export function newPostEmail(opts: { artistName: string; preview: string; postUrl: string }): EmailTemplate {
  const subject = `${opts.artistName} posted a new update`;
  const body = `
    <p style="margin:0 0 16px 0;">${opts.artistName} just shared an update.</p>
    <p style="margin:0 0 24px 0;padding:16px;background:rgba(239,231,216,0.05);border-left:2px solid #e8a23d;border-radius:4px;color:#efe7d8;font-style:italic;">${escapeHtml(opts.preview)}</p>
    ${ctaButton("Read the post", opts.postUrl)}`;
  return { subject, html: emailShell(`New from ${escapeHtml(opts.artistName)}`, body) };
}

export function newReleaseEmail(opts: { artistName: string; releaseTitle: string; releaseUrl: string }): EmailTemplate {
  const subject = `${opts.artistName} just dropped: ${opts.releaseTitle}`;
  const body = `
    <p style="margin:0 0 8px 0;">${escapeHtml(opts.artistName)} has a new release.</p>
    <p style="margin:0 0 24px 0;font-family:'Anton','Impact',sans-serif;font-size:28px;letter-spacing:0.02em;text-transform:uppercase;color:#efe7d8;">${escapeHtml(opts.releaseTitle)}</p>
    ${ctaButton("Listen now", opts.releaseUrl)}`;
  return { subject, html: emailShell(`New release`, body) };
}

export function premiereScheduledEmail(opts: { artistName: string; premiereTitle: string; scheduledStart: string; premiereUrl: string }): EmailTemplate {
  const when = new Date(opts.scheduledStart).toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" });
  const subject = `${opts.artistName} scheduled a premiere: ${opts.premiereTitle}`;
  const body = `
    <p style="margin:0 0 8px 0;">${escapeHtml(opts.artistName)} scheduled a premiere.</p>
    <p style="margin:0 0 8px 0;font-family:'Anton','Impact',sans-serif;font-size:28px;letter-spacing:0.02em;text-transform:uppercase;color:#efe7d8;">${escapeHtml(opts.premiereTitle)}</p>
    <p style="margin:0 0 24px 0;font-family:'Space Mono',ui-monospace,monospace;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#e8a23d;">${escapeHtml(when)}</p>
    ${ctaButton("Add to calendar", opts.premiereUrl)}`;
  return { subject, html: emailShell(`Premiere scheduled`, body) };
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

// ── sendEmail ───────────────────────────────────────────────────────────
export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
};

export async function sendEmail(input: SendEmailInput): Promise<{ ok: boolean; mock?: boolean; error?: string }> {
  if (!isConfigured) {
    // Dev mode — log to console so the team can see what would have been sent.
    console.log(`[email:dev] to=${input.to} subject=${input.subject}`);
    console.log(`[email:dev] html:\n${input.html.slice(0, 400)}…`);
    return { ok: true, mock: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: input.to,
        subject: input.subject,
        html: input.html,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[email] Resend error:", res.status, text);
      return { ok: false, error: `resend ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error("[email] send failed:", err);
    return { ok: false, error: err instanceof Error ? err.message : "unknown" };
  }
}

export { APP_URL, isConfigured as isEmailConfigured };
