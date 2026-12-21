const RESEND_API_URL = "https://api.resend.com/emails";

const escapeHtml = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const buildEmailHtml = ({ heading, bodyText, actionLabel, actionUrl, footerText }) => `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#141414;color:#f5f5f5;padding:32px 16px;">
    <div style="max-width:520px;margin:0 auto;background:#1c1c1e;border:1px solid #2e2e32;border-radius:16px;padding:32px;">
      <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#f5f5f5;margin-bottom:24px;">
        Chatty<span style="color:#d4af67;">.</span>
      </div>
      <h1 style="font-size:22px;font-weight:600;margin:0 0 12px;color:#f5f5f5;">${heading}</h1>
      <p style="font-size:14px;line-height:1.6;color:#a1a1aa;margin:0 0 24px;">${bodyText}</p>
      <a href="${actionUrl}" style="display:inline-block;background:linear-gradient(135deg,#e8c98a 0%,#d4af67 50%,#a88b52 100%);color:#141414;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:10px;">
        ${actionLabel}
      </a>
      <p style="font-size:12px;line-height:1.5;color:#71717a;margin:24px 0 0;word-break:break-all;">
        If the button doesn't work, copy and paste this link:<br />
        <a href="${actionUrl}" style="color:#d4af67;">${actionUrl}</a>
      </p>
      <p style="font-size:12px;color:#71717a;margin:16px 0 0;border-top:1px solid #2e2e32;padding-top:16px;">
        ${footerText}
      </p>
    </div>
  </div>
`;

const sendEmail = async ({ to, subject, html, text, devLabel, devUrl }) => {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Chatty <onboarding@resend.dev>";

  if (!apiKey) {
    // Development fallback when no email provider is configured yet
    console.log(`\n[DEV EMAIL · ${devLabel}] To: ${to}\nSubject: ${subject}\nLink: ${devUrl}\n`);
    return { delivered: false, previewMode: true };
  }

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      text,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(`Email delivery failed (${response.status}): ${errorBody}`);
  }

  return { delivered: true, previewMode: false };
};

export const getFrontendBaseUrl = () =>
  (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");

export const sendVerificationEmail = async ({ to, fullName, token }) => {
  const verifyUrl = `${getFrontendBaseUrl()}/verify-email/${token}`;
  const greeting = fullName ? `Hi ${escapeHtml(fullName)},` : "Hi there,";
  return sendEmail({
    to,
    subject: "Verify your Chatty email address",
    devLabel: "VERIFY EMAIL",
    devUrl: verifyUrl,
    text: `${greeting}\n\nVerify your Chatty email address by opening this link (valid for 24 hours):\n${verifyUrl}\n\nIf you didn't create an account, you can ignore this email.`,
    html: buildEmailHtml({
      heading: "Verify your email address",
      bodyText: `${greeting} Please confirm your email address to secure your Chatty account. This link expires in 24 hours.`,
      actionLabel: "Verify email",
      actionUrl: verifyUrl,
      footerText: "If you didn't create a Chatty account, you can safely ignore this email.",
    }),
  });
};

export const sendPasswordResetEmail = async ({ to, fullName, token }) => {
  const resetUrl = `${getFrontendBaseUrl()}/reset-password/${token}`;
  const greeting = fullName ? `Hi ${escapeHtml(fullName)},` : "Hi there,";
  return sendEmail({
    to,
    subject: "Reset your Chatty password",
    devLabel: "PASSWORD RESET",
    devUrl: resetUrl,
    text: `${greeting}\n\nReset your Chatty password by opening this link (valid for 1 hour):\n${resetUrl}\n\nIf you didn't request this, you can safely ignore this email.`,
    html: buildEmailHtml({
      heading: "Reset your password",
      bodyText: `${greeting} We received a request to reset the password for your Chatty account. This link expires in 1 hour.`,
      actionLabel: "Reset password",
      actionUrl: resetUrl,
      footerText: "If you didn't request a password reset, you can safely ignore this email — your password will stay unchanged.",
    }),
  });
};
