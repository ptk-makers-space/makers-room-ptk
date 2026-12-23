import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getSessionContext } from '@/lib/bookings/service';
import { requestIntelCode } from '@/lib/verification/service';

const requestSchema = z.object({ email: z.string().trim().min(3).max(254) });

/** Email a confirmation code to the member's Intel address. */
export async function POST(request: Request) {
  const session = await getSessionContext();
  if (!session) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter your Intel email address.' }, { status: 400 });
  }

  const result = await requestIntelCode(session, parsed.data.email);
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 400 });
  return NextResponse.json({ email: result.email });
}
