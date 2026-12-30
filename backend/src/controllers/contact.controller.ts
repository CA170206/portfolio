import { Request, Response } from 'express';
import nodemailer from 'nodemailer';
import prisma from '../config/prisma';
import { validateRequired } from '../utils/validation';

const DEFAULT_RECIPIENT = 'chaitanyaanmulwar1702@gmail.com';

const isValidEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const escapeHtml = (str: string): string =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

async function sendViaSmtp(params: {
  to: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<boolean> {
  const user = (process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
  const pass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();

  if (!user || !pass) return false;

  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"${params.senderName} via Portfolio" <${user}>`,
    to: params.to,
    replyTo: `${params.senderName} <${params.senderEmail}>`,
    subject: params.subject,
    text: `New Portfolio Contact Message\n\nFrom: ${params.senderName} (${params.senderEmail})\nSubject: ${params.subject}\n\nMessage:\n${params.message}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
        <h2 style="color: #b48316; border-bottom: 2px solid #d6a83a; padding-bottom: 8px;">New Portfolio Message</h2>
        <p><strong>Name:</strong> ${escapeHtml(params.senderName)}</p>
        <p><strong>Email:</strong> <a href="mailto:${escapeHtml(params.senderEmail)}">${escapeHtml(params.senderEmail)}</a></p>
        <p><strong>Subject:</strong> ${escapeHtml(params.subject)}</p>
        <div style="margin-top: 16px; padding: 14px; background: #f8fafc; border-left: 3px solid #d6a83a; white-space: pre-wrap;">${escapeHtml(params.message)}</div>
      </div>
    `,
  });

  return true;
}

async function sendViaResend(params: {
  to: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<boolean> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return false;

  const from = (process.env.RESEND_FROM_EMAIL || 'Portfolio Contact <onboarding@resend.dev>').trim();

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      reply_to: params.senderEmail,
      subject: params.subject,
      text: `From: ${params.senderName} (${params.senderEmail})\n\n${params.message}`,
    }),
  });

  return res.ok;
}

async function sendViaWeb3Forms(params: {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
}): Promise<boolean> {
  const accessKey = (process.env.WEB3FORMS_ACCESS_KEY || '').trim();
  if (!accessKey) return false;

  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      access_key: accessKey,
      name: params.senderName,
      email: params.senderEmail,
      subject: params.subject,
      message: params.message,
      from_name: 'Portfolio Contact Form',
    }),
  });

  if (!res.ok) return false;
  const data = (await res.json().catch(() => null)) as { success?: boolean } | null;
  return Boolean(data?.success);
}

export const submitContactMessageController = async (req: Request, res: Response): Promise<void> => {
  const { name, email, subject, message } = req.body as {
    name?: string;
    email?: string;
    subject?: string;
    message?: string;
  };

  const validation = validateRequired([
    { name: 'name', value: name },
    { name: 'email', value: email },
    { name: 'message', value: message },
  ]);

  if (!validation.isValid) {
    res.status(400).json({
      success: false,
      message: validation.message,
    });
    return;
  }

  const cleanName = name!.trim();
  const cleanEmail = email!.trim();
  const cleanSubject = subject?.trim() || `Portfolio Inquiry from ${cleanName}`;
  const cleanMessage = message!.trim();

  if (!isValidEmail(cleanEmail)) {
    res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.',
    });
    return;
  }

  const recipientEmail = (
    process.env.CONTACT_TO_EMAIL ||
    process.env.ADMIN_EMAIL ||
    DEFAULT_RECIPIENT
  ).trim();

  let emailSent = false;
  let deliveryError: string | null = null;

  try {
    emailSent = await sendViaSmtp({
      to: recipientEmail,
      senderName: cleanName,
      senderEmail: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
    });

    if (!emailSent) {
      emailSent = await sendViaResend({
        to: recipientEmail,
        senderName: cleanName,
        senderEmail: cleanEmail,
        subject: cleanSubject,
        message: cleanMessage,
      });
    }

    if (!emailSent) {
      emailSent = await sendViaWeb3Forms({
        senderName: cleanName,
        senderEmail: cleanEmail,
        subject: cleanSubject,
        message: cleanMessage,
      });
    }
  } catch (err) {
    deliveryError = err instanceof Error ? err.message : 'Email delivery error';
    console.error('[contactController] Failed to send email:', err);
  }

  let savedToDb = false;
  try {
    await prisma.contactMessage.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        subject: cleanSubject,
        message: cleanMessage,
        emailSent,
      },
    });
    savedToDb = true;
  } catch (err) {
    console.warn('[contactController] Could not persist contact message to DB:', err);
  }

  if (!emailSent) {
    res.status(savedToDb ? 202 : 503).json({
      success: false,
      emailSent: false,
      savedToDb,
      message:
        deliveryError ||
        'Email transport is not configured yet on the server (set SMTP_USER & SMTP_PASS or WEB3FORMS_ACCESS_KEY).',
    });
    return;
  }

  res.status(200).json({
    success: true,
    emailSent: true,
    savedToDb,
    message: `Your message has been sent to ${recipientEmail}.`,
  });
};
