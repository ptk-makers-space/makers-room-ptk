import 'server-only';

import nodemailer from 'nodemailer';

import { getGmailAppPassword, getGmailUser } from '@/lib/supabase/env';

import { CODE_TTL_MINUTES } from './intel-email';

/**
 * Email the one-time code that proves the member can read this Intel mailbox.
 * Sent through the makerspace Gmail account, which needs no sending domain.
 */
export async function sendIntelVerificationEmail(to: string, code: string): Promise<void> {
  const user = getGmailUser();
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass: getGmailAppPassword() },
    // Fail fast rather than hold the request open when Gmail is unreachable.
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
  });

  try {
    await transport.sendMail({
      from: `MakersRoom PTK <${user}>`,
      to,
      subject: `${code} is your MakersRoom PTK verification code`,
      text:
        `Your MakersRoom PTK verification code is ${code}.\n` +
        `It expires in ${CODE_TTL_MINUTES} minutes. If you did not ask for it, ignore this email.\n\n` +
        `קוד האימות שלך ל-MakersRoom PTK הוא ${code}. הקוד תקף ל-${CODE_TTL_MINUTES} דקות.`,
      html:
        `<p>Your MakersRoom PTK verification code is:</p>` +
        `<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>` +
        `<p>It expires in ${CODE_TTL_MINUTES} minutes. If you did not ask for it, ignore this email.</p>` +
        `<p dir="rtl">קוד האימות שלך ל-MakersRoom PTK מופיע למעלה. הקוד תקף ל-${CODE_TTL_MINUTES} דקות.</p>`,
    });
  } finally {
    transport.close();
  }
}
