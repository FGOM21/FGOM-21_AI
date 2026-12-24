import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";

export interface SupportTicketInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface SupportTicketResult {
  ticketNumber: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  priority: "high" | "medium" | "normal";
  category: string;
  timestamp: string;
  createdAtIso: string;
  adminEmailSent: boolean;
  customerEmailSent: boolean;
  smtpConfigured: boolean;
  storageMode: "zero-storage-email-only";
  deliveryNote: string;
}

export type StoredSupportTicket = SupportTicketResult;

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function classifyTicket(subject: string, message: string): { priority: "high" | "medium" | "normal"; category: string } {
  const combined = `${subject} ${message}`.toLowerCase();
  if (/(عاجل|خطأ|معطل|لا يعمل|مشكلة دفع|اختراق|urgent|crash|down|error|payment|security)/i.test(combined)) {
    return { priority: "high", category: "دعم تقني عاجل" };
  }
  if (/(اشتراك|باقة|سعر|فاتورة|مبيعات|billing|plan|pro|invoice)/i.test(combined)) {
    return { priority: "medium", category: "الاشتراكات والفوترة" };
  }
  return { priority: "normal", category: "استفسار ودعم فني" };
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT?.trim() || "465");
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE.trim().toLowerCase() === "true"
    : port === 465;
  const user = process.env.SMTP_USER?.trim() || "";
  const pass = (process.env.SMTP_PASS?.trim() || "").replace(/\s+/g, "");
  const adminEmail = process.env.SUPPORT_ADMIN_EMAIL?.trim() || user;
  const fromName = process.env.SUPPORT_FROM_NAME?.trim() || "FGOM21 AI Support";
  const configured = Boolean(user && pass && adminEmail);
  return { host, port, secure, user, pass, adminEmail, fromName, configured };
}

export function getSupportMailerStatus() {
  const cfg = getSmtpConfig();
  return {
    engine: "FGOM21 Nodemailer Support Engine",
    storageMode: "zero-storage-email-only",
    localPersistence: false,
    smtpConfigured: cfg.configured,
    smtpHost: cfg.host,
    smtpPort: cfg.port,
    adminEmailSet: Boolean(cfg.adminEmail),
  };
}

function getLogoAttachment(): Array<{ filename: string; path: string; cid: string }> {
  const candidates = [
    path.resolve(process.cwd(), "public", "logo.png"),
    path.resolve(process.cwd(), "dist", "logo.png"),
    path.resolve(process.cwd(), "public", "logo.jpg"),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        return [{ filename: "fgom21-logo.png", path: p, cid: "fgom21-logo" }];
      }
    } catch {}
  }
  return [];
}

function buildAdminEmailHtml(ticket: StoredSupportTicket, hasLogo: boolean): string {
  const priorityColor =
    ticket.priority === "high" ? "#f87171" : ticket.priority === "medium" ? "#fbbf24" : "#34d399";
  const priorityBg =
    ticket.priority === "high" ? "#450a0a" : ticket.priority === "medium" ? "#451a03" : "#022c22";
  const priorityLabel =
    ticket.priority === "high" ? "أولوية عالية" : ticket.priority === "medium" ? "أولوية متوسطة" : "أولوية عادية";

  const logoMarkup = hasLogo
    ? `<img src="cid:fgom21-logo" alt="FGOM21 AI" width="42" height="42" style="display:block;border-radius:10px;border:1px solid #10b98155;" />`
    : `<div style="width:42px;height:42px;border-radius:10px;background:#064e3b;color:#34d399;font-weight:800;font-size:15px;line-height:42px;text-align:center;">F21</div>`;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:20px 12px;background-color:#07090b;font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#f3f4f6;direction:rtl;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background-color:#0f1216;border:1px solid #1e2530;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="height:4px;background:linear-gradient(90deg,#10b981,#06b6d4,#10b981);font-size:0;line-height:0;">&nbsp;</td>
    </tr>
    <tr>
      <td style="padding:24px 24px 18px;border-bottom:1px solid #1c232d;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="52" valign="middle">${logoMarkup}</td>
            <td valign="middle" style="padding-right:12px;">
              <div style="font-size:11px;font-weight:700;color:#34d399;letter-spacing:1.2px;text-transform:uppercase;">FGOM21 AI • SUPPORT DESK</div>
              <div style="font-size:18px;font-weight:700;color:#ffffff;margin-top:3px;">تذكرة دعم فني جديدة</div>
            </td>
            <td align="left" valign="middle">
              <span style="display:inline-block;background:${priorityBg};color:${priorityColor};border:1px solid ${priorityColor}55;padding:5px 12px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap;">${priorityLabel}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0d10;border:1px solid #1c232d;border-radius:14px;margin-bottom:20px;">
          <tr>
            <td style="padding:14px 16px;border-bottom:1px solid #171d26;">
              <span style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px;">رقم التذكرة</span>
              <span style="font-family:Consolas,Monaco,monospace;font-size:15px;font-weight:700;color:#34d399;letter-spacing:0.6px;">#${escapeHtml(ticket.ticketNumber)}</span>
            </td>
            <td style="padding:14px 16px;border-bottom:1px solid #171d26;border-right:1px solid #171d26;">
              <span style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px;">التصنيف</span>
              <span style="font-size:13px;font-weight:600;color:#e5e7eb;">${escapeHtml(ticket.category)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 16px;border-bottom:1px solid #171d26;">
              <span style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px;">اسم العميل</span>
              <span style="font-size:14px;font-weight:600;color:#ffffff;">${escapeHtml(ticket.name)}</span>
            </td>
            <td style="padding:14px 16px;border-bottom:1px solid #171d26;border-right:1px solid #171d26;">
              <span style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px;">البريد الإلكتروني</span>
              <span style="font-size:13px;font-weight:600;color:#38bdf8;">${escapeHtml(ticket.email)}</span>
            </td>
          </tr>
          <tr>
            <td colspan="2" style="padding:14px 16px;">
              <span style="font-size:11px;color:#9ca3af;display:block;margin-bottom:3px;">الموضوع</span>
              <span style="font-size:14px;font-weight:700;color:#ffffff;">${escapeHtml(ticket.subject)}</span>
              <div style="font-size:11px;color:#6b7280;margin-top:6px;">${escapeHtml(ticket.timestamp)}</div>
            </td>
          </tr>
        </table>

        <div style="font-size:12px;font-weight:700;color:#9ca3af;margin-bottom:8px;">تفاصيل الرسالة</div>
        <div style="background-color:#0a0d10;border:1px solid #1c232d;border-right:3px solid #10b981;border-radius:12px;padding:16px 18px;line-height:1.85;color:#e5e7eb;white-space:pre-wrap;font-size:14px;">${escapeHtml(ticket.message)}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background-color:#0a0d10;border-top:1px solid #1c232d;text-align:center;font-size:11px;color:#6b7280;">
        نظام إدارة التذاكر الداخلي • FGOM21 AI
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function loadSecretCustomerTemplate(ticket: StoredSupportTicket): string | null {
  const candidates = [
    process.env.SUPPORT_CUSTOMER_TEMPLATE_PATH?.trim()
      ? path.resolve(process.cwd(), process.env.SUPPORT_CUSTOMER_TEMPLATE_PATH.trim())
      : "",
    "/etc/secrets/support-customer-template.secret.html",
    path.resolve(process.cwd(), "server", "secrets", "support-customer-template.secret.html"),
  ].filter(Boolean);

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf8");
        return raw
          .replace(/\{\{TICKET_NUMBER\}\}/g, escapeHtml(ticket.ticketNumber))
          .replace(/\{\{CUSTOMER_NAME\}\}/g, escapeHtml(ticket.name))
          .replace(/\{\{CUSTOMER_EMAIL\}\}/g, escapeHtml(ticket.email))
          .replace(/\{\{SUBJECT\}\}/g, escapeHtml(ticket.subject))
          .replace(/\{\{CATEGORY\}\}/g, escapeHtml(ticket.category))
          .replace(/\{\{TIMESTAMP\}\}/g, escapeHtml(ticket.timestamp))
          .replace(/\{\{MESSAGE\}\}/g, escapeHtml(ticket.message));
      }
    } catch {}
  }
  return null;
}

function buildCustomerReceiptHtml(ticket: StoredSupportTicket, hasLogo: boolean): string {
  const secretHtml = loadSecretCustomerTemplate(ticket);
  if (secretHtml) return secretHtml;

  const logoMarkup = hasLogo
    ? `<img src="cid:fgom21-logo" alt="FGOM21 AI" width="52" height="52" style="display:block;margin:0 auto 12px;border-radius:14px;border:1px solid #10b98155;" />`
    : `<div style="width:52px;height:52px;margin:0 auto 12px;border-radius:14px;background:#064e3b;color:#34d399;font-weight:800;font-size:18px;line-height:52px;text-align:center;">F21</div>`;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:20px 12px;background-color:#07090b;font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#f3f4f6;direction:rtl;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background-color:#0f1216;border:1px solid #1e2530;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="height:4px;background:linear-gradient(90deg,#10b981,#06b6d4,#10b981);font-size:0;line-height:0;">&nbsp;</td>
    </tr>
    <tr>
      <td style="padding:30px 24px 22px;text-align:center;background:radial-gradient(circle at top,#064e3b55,transparent 70%);border-bottom:1px solid #1c232d;">
        ${logoMarkup}
        <div style="font-size:11px;font-weight:700;color:#34d399;letter-spacing:1.6px;text-transform:uppercase;">FGOM21 AI</div>
        <h1 style="margin:8px 0 6px;font-size:21px;font-weight:700;color:#ffffff;">تم استلام طلبك بنجاح</h1>
        <p style="margin:0 0 16px;font-size:13px;color:#9ca3af;">فريق الدعم الفني يراجع تذكرتك الآن وسنتواصل معك قريباً</p>
        <div style="display:inline-block;background-color:#062c22;border:1px solid #10b98166;color:#6ee7b7;padding:7px 18px;border-radius:999px;font-family:Consolas,Monaco,monospace;font-size:14px;font-weight:700;letter-spacing:0.6px;">
          #${escapeHtml(ticket.ticketNumber)}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0d10;border:1px solid #1c232d;border-radius:12px;">
          <tr>
            <td width="33%" align="center" style="padding:12px 6px;">
              <div style="font-size:11px;font-weight:700;color:#34d399;">● 1. تم الاستلام</div>
            </td>
            <td width="34%" align="center" style="padding:12px 6px;border-right:1px solid #171d26;border-left:1px solid #171d26;">
              <div style="font-size:11px;font-weight:600;color:#fbbf24;">○ 2. قيد المراجعة</div>
            </td>
            <td width="33%" align="center" style="padding:12px 6px;">
              <div style="font-size:11px;font-weight:600;color:#6b7280;">○ 3. الرد والحل</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 24px 26px;line-height:1.85;font-size:14px;color:#d1d5db;">
        <p style="margin:0 0 12px;color:#ffffff;font-size:15px;">مرحباً <strong>${escapeHtml(ticket.name)}</strong>،</p>
        <p style="margin:0 0 18px;color:#9ca3af;">نشكرك على تواصلك مع منصة <strong style="color:#ffffff;">FGOM21 AI</strong>. تم فتح تذكرة رسمية لطلبك وحفظ كامل التفاصيل أدناه للمتابعة:</p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0d10;border:1px solid #1c232d;border-radius:14px;margin-bottom:22px;">
          <tr>
            <td style="padding:14px 16px;border-bottom:1px solid #171d26;">
              <span style="font-size:11px;color:#6b7280;display:block;margin-bottom:3px;">موضوع التذكرة</span>
              <span style="font-size:14px;font-weight:700;color:#ffffff;">${escapeHtml(ticket.subject)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:12px 16px;border-bottom:1px solid #171d26;">
              <span style="font-size:11px;color:#6b7280;display:block;margin-bottom:3px;">التصنيف والتوقيت</span>
              <span style="font-size:12px;color:#d1d5db;">${escapeHtml(ticket.category)} &nbsp;•&nbsp; ${escapeHtml(ticket.timestamp)}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 16px;">
              <span style="font-size:11px;color:#34d399;font-weight:700;display:block;margin-bottom:6px;">نسخة من رسالتك</span>
              <div style="color:#d1d5db;white-space:pre-wrap;font-size:13px;line-height:1.8;">${escapeHtml(ticket.message)}</div>
            </td>
          </tr>
        </table>

        <div style="text-align:center;">
          <a href="https://fgom21-ai-7jgc.onrender.com/" style="display:inline-block;background:linear-gradient(135deg,#10b981,#059669);color:#ffffff;text-decoration:none;font-weight:700;padding:12px 28px;border-radius:12px;font-size:14px;">العودة إلى منصة FGOM21 AI</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background-color:#0a0d10;border-top:1px solid #1c232d;text-align:center;font-size:11px;color:#6b7280;line-height:1.7;">
        هذه رسالة تأكيد تلقائية من نظام الدعم الفني — احتفظ برقم التذكرة للمراجعة.<br />
        © FGOM21 AI Platform
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function processSupportTicketWithNodemailer(
  input: SupportTicketInput
): Promise<SupportTicketResult> {
  const timestamp = new Date().toLocaleString("ar-SA", { timeZone: "Asia/Riyadh" });
  const ticketNumber = "TKT-" + Date.now().toString().slice(-6);
  const { priority, category } = classifyTicket(input.subject, input.message);
  const cfg = getSmtpConfig();

  const ticket: SupportTicketResult = {
    ticketNumber,
    name: input.name,
    email: input.email,
    subject: input.subject,
    message: input.message,
    priority,
    category,
    timestamp,
    createdAtIso: new Date().toISOString(),
    adminEmailSent: false,
    customerEmailSent: false,
    smtpConfigured: cfg.configured,
    storageMode: "zero-storage-email-only",
    deliveryNote: "",
  };

  if (cfg.configured) {
    try {
      const transporter = nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        auth: {
          user: cfg.user,
          pass: cfg.pass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
      });

      const fromAddress = `"${cfg.fromName}" <${cfg.user}>`;
      const logoAttachments = getLogoAttachment();
      const hasLogo = logoAttachments.length > 0;
      const customCustomerHtml = loadSecretCustomerTemplate(ticket);

      // 1) Send rich ticket notification directly to Admin (Zero-Storage: nothing saved on disk)
      const adminSend = transporter
        .sendMail({
          from: fromAddress,
          to: cfg.adminEmail,
          subject: `[FGOM21 Support #${ticketNumber}] ${input.subject}`,
          html: buildAdminEmailHtml(ticket, hasLogo),
          attachments: logoAttachments,
          text: `تذكرة دعم فني جديدة #${ticketNumber}\nالعميل: ${input.name} (${input.email})\nالموضوع: ${input.subject}\nالرسالة:\n${input.message}`,
        })
        .then(() => {
          ticket.adminEmailSent = true;
        })
        .catch((err) => {
          console.error("[FGOM21 SupportMailer] Admin email failed:", err?.message || err);
        });

      // 2) Send branded confirmation receipt to Customer / Visitor (using private Stripo HTML template)
      const customerSend = transporter
        .sendMail({
          from: fromAddress,
          to: input.email,
          subject: `تم استلام تذكرتك #${ticketNumber} — FGOM21 AI`,
          html: customCustomerHtml || buildCustomerReceiptHtml(ticket, hasLogo),
          attachments: customCustomerHtml ? [] : logoAttachments,
          text: `مرحباً ${input.name}،\nتم استلام تذكرتك رقم #${ticketNumber} بنجاح في منصة FGOM21 AI.\nالموضوع: ${input.subject}\nسيتواصل معك فريق الدعم الفني قريباً.`,
        })
        .then(() => {
          ticket.customerEmailSent = true;
        })
        .catch((err) => {
          console.error("[FGOM21 SupportMailer] Customer receipt failed:", err?.message || err);
        });

      await Promise.allSettled([adminSend, customerSend]);

      if (ticket.adminEmailSent && ticket.customerEmailSent) {
        ticket.deliveryNote = "تم إرسال التذكرة مباشرة لبريد الدعم الفني وإرسال إيصال تأكيد لبريد العميل بدون أي تخزين على الخادم.";
      } else if (ticket.adminEmailSent) {
        ticket.deliveryNote = "تم إرسال التذكرة مباشرة لبريد الدعم الفني بنجاح بدون أي تخزين على الخادم.";
      } else {
        ticket.deliveryNote = "تعذر إرسال التذكرة عبر SMTP حالياً. يرجى التحقق من إعدادات البريد والمحاولة مجدداً.";
      }
    } catch (err: any) {
      console.error("[FGOM21 SupportMailer] Transport error:", err?.message || err);
      ticket.deliveryNote = "تعذر الاتصال بخادم البريد الإلكتروني (SMTP) حالياً.";
    }
  } else {
    ticket.deliveryNote = "خدمة البريد الإلكتروني (SMTP) غير مفعلة حالياً على الخادم.";
  }

  // Zero-Storage Privacy Guarantee: NEVER write visitor support data to disk or local JSON files.
  return ticket;
}
