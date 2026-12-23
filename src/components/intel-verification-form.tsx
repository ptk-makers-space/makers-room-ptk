'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function post(url: string, body: unknown): Promise<{ ok: boolean; error?: string; email?: string }> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    return response.ok
      ? { ok: true, email: payload.email }
      : { ok: false, error: payload.error ?? 'Something went wrong.' };
  } catch (cause) {
    return { ok: false, error: cause instanceof Error ? cause.message : 'Network error.' };
  }
}

export function IntelVerificationForm({ suggestedEmail }: { suggestedEmail: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(suggestedEmail);
  const [code, setCode] = useState('');
  /** Address the latest code went to; null while still on the email step. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function sendCode(event?: React.FormEvent) {
    event?.preventDefault();
    setIsBusy(true);
    setError(null);
    setNotice(null);
    const result = await post('/api/intel-verification', { email });
    setIsBusy(false);
    if (!result.ok) {
      setError(result.error ?? null);
      return;
    }
    setSentTo(result.email ?? email);
    setCode('');
    setNotice('Code sent. It can take a minute to arrive; check your junk folder too.');
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setIsBusy(true);
    setError(null);
    setNotice(null);
    const result = await post('/api/intel-verification/confirm', { code });
    setIsBusy(false);
    if (!result.ok) {
      setError(result.error ?? null);
      return;
    }
    router.push('/');
    router.refresh();
  }

  const inputClass =
    'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900';
  const primaryClass =
    'w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50';

  const feedback = (
    <>
      {error ? (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}
      {notice ? <p className="text-sm text-emerald-700">{notice}</p> : null}
    </>
  );

  if (sentTo === null) {
    return (
      <form onSubmit={sendCode} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">Intel email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            autoComplete="email"
            placeholder="first.last@intel.com"
            className={inputClass}
          />
        </label>
        {feedback}
        <button type="submit" disabled={isBusy} className={primaryClass}>
          {isBusy ? 'Sending…' : 'Send me a code'}
        </button>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setSentTo('');
          }}
          className="w-full text-sm text-slate-500 hover:text-slate-900"
        >
          I already have a code
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={confirm} className="space-y-4">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600">
          {sentTo ? `Code sent to ${sentTo}` : 'Code from the email'}
        </span>
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123456"
          className={`${inputClass} text-center text-lg tracking-[0.4em]`}
        />
      </label>
      {feedback}
      <button type="submit" disabled={isBusy || code.length !== 6} className={primaryClass}>
        {isBusy ? 'Checking…' : 'Confirm'}
      </button>
      <div className="flex justify-between text-sm text-slate-500">
        {sentTo ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => sendCode()}
            className="hover:text-slate-900 disabled:opacity-50"
          >
            Send a new code
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => {
            setError(null);
            setNotice(null);
            setSentTo(null);
          }}
          className="hover:text-slate-900"
        >
          {sentTo ? 'Use a different address' : 'Back'}
        </button>
      </div>
    </form>
  );
}
