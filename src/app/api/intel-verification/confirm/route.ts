import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getSessionContext } from '@/lib/bookings/service';
import { confirmIntelCode } from '@/lib/verification/service';

const confirmSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/) });

/** Check the emailed code and mark the member's Intel address as confirmed. */
export async function POST(request: Request) {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const parsed = confirmSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter the 6-digit code from the email.' }, { status: 400 });
  }

  const result = await confirmIntelCode(session, parsed.data.code);
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 400 });
  return NextResponse.json({ email: result.email });
}
