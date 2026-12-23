import { redirect } from 'next/navigation';

import { IntelVerificationForm } from '@/components/intel-verification-form';
import { getSessionContext } from '@/lib/bookings/service';
import { normalizeIntelEmail } from '@/lib/verification/intel-email';
import { isIntelVerified } from '@/lib/verification/status';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Confirm your Intel email · MakersRoom PTK' };

export default async function VerifyEmailPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');
  if (isIntelVerified(session.profile)) redirect('/');

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Confirm your Intel email</h1>
        <p className="mt-2 mb-6 text-sm text-slate-500">
          The printers are for Intel employees. Enter your Intel address and we will email
          you a 6-digit code; once you confirm it you can book prints. You only need to do
          this once.
        </p>

        <IntelVerificationForm
          suggestedEmail={normalizeIntelEmail(session.profile.email) ?? ''}
        />

        <form action="/auth/signout" method="post" className="mt-6 text-center">
          <button type="submit" className="text-sm text-slate-500 hover:text-slate-900">
            Signed in as {session.profile.email} · Sign out
          </button>
        </form>
      </div>
    </main>
  );
}
