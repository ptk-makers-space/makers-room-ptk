import 'server-only';

import { getPrintReminderFrom, getResendApiKey } from '@/lib/supabase/env';

import { CODE_TTL_MINUTES } from './intel-email';

/** Email the one-time code that proves the member can read this Intel mailbox. */
export async function sendIntelVerificationEmail(to: string, code: string): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getResendApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: getPrintReminderFrom(),
      to: [to],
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
    }),
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Resend rejected the verification email (${response.status}): ${detail}`);
  }
}
