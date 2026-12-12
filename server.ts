import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import nodemailer from 'nodemailer';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const BOOTSTRAPPED_ADMIN_EMAIL = (
  process.env.ADMIN_NOTIFICATION_EMAIL || 'sujalmamidwar19@gmail.com'
).toLowerCase();

interface FirebaseConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseConfig {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseConfig;
}

const firebaseConfig = loadFirebaseConfig();
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  token: string;
}

async function verifyFirebaseBearerToken(authHeader?: string): Promise<VerifiedCaller | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) return null;

  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${firebaseConfig.projectId}`,
      audience: firebaseConfig.projectId,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    const emailVerified = payload.email_verified === true;
    if (!uid || !email || !emailVerified) return null;
    return { uid, email, emailVerified, token };
  } catch {
    return null;
  }
}

async function isCallerAdminInFirestore(caller: VerifiedCaller): Promise<boolean> {
  if (caller.email === BOOTSTRAPPED_ADMIN_EMAIL && caller.emailVerified) {
    return true;
  }
  try {
    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(dbId)}/documents/users/${encodeURIComponent(caller.uid)}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${caller.token}` },
    });
    if (!resp.ok) return false;
    const data = (await resp.json()) as {
      fields?: {
        role?: { stringValue?: string };
        status?: { stringValue?: string };
      };
    };
    return (
      data.fields?.role?.stringValue === 'admin' &&
      data.fields?.status?.stringValue === 'approved'
    );
  } catch {
    return false;
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

interface ApprovalEmailBody {
  toEmail?: string;
  recipientName?: string;
  eventType?: 'SIGNUP_REQUEST' | 'APPROVED' | 'REJECTED' | 'ROLE_UPDATED';
  role?: string;
  branch?: string;
  rejectionReason?: string;
  actorName?: string;
}

function buildEmailContent(body: Required<Pick<ApprovalEmailBody, 'recipientName' | 'eventType'>> & ApprovalEmailBody) {
  const safeName = escapeHtml(body.recipientName);
  const safeRole = escapeHtml((body.role || 'staff').toUpperCase());
  const safeBranch = escapeHtml(body.branch === 'all' ? 'All Branches (Dhankawadi & Nahre)' : body.branch || 'Dhankawadi');
  const safeReason = escapeHtml(body.rejectionReason || '');
  const safeActor = escapeHtml(body.actorName || 'Admin');

  if (body.eventType === 'SIGNUP_REQUEST') {
    const subject = `Blossom Inn Lodge: New ${safeRole} Signup Approval Request — ${body.recipientName}`;
    const text = [
      `New account approval request for Blossom Inn Lodge Portal:`,
      `Applicant: ${body.recipientName} (${body.toEmail || ''})`,
      `Requested Role: ${body.role || 'staff'}`,
      `Branch: ${body.branch || 'Dhankawadi'}`,
      `Please sign in to the Admin Review Dashboard to approve or reject this one-time access request.`,
    ].join('\n');
    const html = `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#9d174d;margin:0 0 12px;">Blossom Inn Lodge — Approval Required</h2>
        <p style="color:#334155;font-size:14px;line-height:1.6;">
          <strong>${safeName}</strong> requested one-time access as <strong>${safeRole}</strong> for <strong>${safeBranch}</strong>.
        </p>
        <p style="color:#475569;font-size:13px;">Open the <strong>Review Dashboard</strong> in Blossom Inn Lodge Portal to approve or reject this request.</p>
      </div>
    `;
    return { subject, text, html };
  }

  if (body.eventType === 'APPROVED') {
    const subject = `Blossom Inn Lodge: Your ${safeRole} Account Has Been Approved`;
    const text = [
      `Hello ${body.recipientName},`,
      `Your Blossom Inn Lodge Portal access has been approved by ${body.actorName || 'Admin'}.`,
      `Assigned Role: ${body.role || 'staff'}`,
      `Assigned Branch: ${body.branch || 'Dhankawadi'}`,
      `You can now sign in and access the portal immediately.`,
    ].join('\n');
    const html = `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #bbf7d0;border-radius:12px;">
        <h2 style="color:#166534;margin:0 0 12px;">Account Approved — Blossom Inn Lodge</h2>
        <p style="color:#334155;font-size:14px;line-height:1.6;">
          Hello <strong>${safeName}</strong>, your one-time access request was approved by <strong>${safeActor}</strong>.
        </p>
        <p style="color:#334155;font-size:14px;">
          Role: <strong>${safeRole}</strong> · Branch: <strong>${safeBranch}</strong>
        </p>
        <p style="color:#475569;font-size:13px;">Sign in to Blossom Inn Lodge Portal to start managing bookings and daily operations.</p>
      </div>
    `;
    return { subject, text, html };
  }

  if (body.eventType === 'REJECTED') {
    const subject = `Blossom Inn Lodge: Account Access Request Update`;
    const text = [
      `Hello ${body.recipientName},`,
      `Your Blossom Inn Lodge Portal access request was not approved by ${body.actorName || 'Admin'}.`,
      body.rejectionReason ? `Note: ${body.rejectionReason}` : '',
      `You may contact the lodge administrator or submit an updated request.`,
    ]
      .filter(Boolean)
      .join('\n');
    const html = `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #fecdd3;border-radius:12px;">
        <h2 style="color:#9f1239;margin:0 0 12px;">Access Request Not Approved</h2>
        <p style="color:#334155;font-size:14px;line-height:1.6;">
          Hello <strong>${safeName}</strong>, your Blossom Inn Lodge access request was declined by <strong>${safeActor}</strong>.
        </p>
        ${safeReason ? `<p style="color:#334155;font-size:14px;"><strong>Reason:</strong> ${safeReason}</p>` : ''}
      </div>
    `;
    return { subject, text, html };
  }

  const subject = `Blossom Inn Lodge: Your Role / Branch Assignment Was Updated`;
  const text = `Hello ${body.recipientName}, your account role is now ${body.role || 'staff'} (${body.branch || 'Dhankawadi'}), updated by ${body.actorName || 'Admin'}.`;
  const html = `
    <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#9d174d;margin:0 0 12px;">Account Role Updated</h2>
      <p style="color:#334155;font-size:14px;line-height:1.6;">
        Hello <strong>${safeName}</strong>, your assignment has been updated by <strong>${safeActor}</strong> to <strong>${safeRole}</strong> (${safeBranch}).
      </p>
    </div>
  `;
  return { subject, text, html };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, smtpConfigured: isSmtpConfigured() });
  });

  app.post('/api/notifications/approval-email', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!caller) {
      res.status(401).json({ error: 'Valid Firebase authentication token required.' });
      return;
    }

    const body = (req.body || {}) as ApprovalEmailBody;
    const validEvents = new Set(['SIGNUP_REQUEST', 'APPROVED', 'REJECTED', 'ROLE_UPDATED']);
    if (!body.eventType || !validEvents.has(body.eventType)) {
      res.status(400).json({ error: 'Invalid notification eventType.' });
      return;
    }

    const recipientName = String(body.recipientName || '').trim().slice(0, 120);
    if (!recipientName) {
      res.status(400).json({ error: 'recipientName is required.' });
      return;
    }

    // Prevent email relay abuse: signup requests can only notify the configured Admin email;
    // approval/rejection/role notifications require verified Admin authorization.
    let targetEmail = '';
    if (body.eventType === 'SIGNUP_REQUEST') {
      targetEmail = BOOTSTRAPPED_ADMIN_EMAIL;
    } else {
      const callerIsAdmin = await isCallerAdminInFirestore(caller);
      if (!callerIsAdmin) {
        res.status(403).json({ error: 'Only an approved Admin can dispatch approval status emails.' });
        return;
      }
      const requestedTarget = String(body.toEmail || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestedTarget) || requestedTarget.length > 200) {
        res.status(400).json({ error: 'Valid recipient email is required.' });
        return;
      }
      targetEmail = requestedTarget;
    }

    const { subject, text, html } = buildEmailContent({
      ...body,
      recipientName,
      eventType: body.eventType,
    });

    if (!isSmtpConfigured()) {
      res.json({
        status: 'logged_smtp_not_configured',
        toEmail: targetEmail,
        subject,
        detail: 'Notification logged. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in server secrets to deliver live emails.',
      });
      return;
    }

    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || `Blossom Inn Lodge <${process.env.SMTP_USER}>`,
        to: targetEmail,
        subject,
        text,
        html,
      });

      res.json({
        status: 'sent',
        toEmail: targetEmail,
        subject,
        detail: `Email delivered to ${targetEmail} via SMTP.`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'SMTP delivery error';
      res.json({
        status: 'failed',
        toEmail: targetEmail,
        subject,
        detail: `SMTP delivery failed: ${message.slice(0, 220)}`,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Blossom Inn Lodge server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
