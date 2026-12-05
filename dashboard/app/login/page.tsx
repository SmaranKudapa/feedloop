'use client';

import { useActionState } from 'react';
import { login } from '@/app/actions';
import { Logo } from '@/components/bits';

export default function Login() {
  const [state, action, pending] = useActionState(login, { error: null as string | null });
  return (
    <main className="login">
      <div className="brand" style={{ marginBottom: 24 }}><Logo size={28} /> Feedloop</div>
      <form action={action} className="panel">
        <h1 style={{ fontSize: '1.4rem', marginBottom: 16 }}>Sign in</h1>
        <label htmlFor="password">Dashboard password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
        <p className="hint">The DASHBOARD_PASSWORD you set in Vercel. If it’s not set, the dashboard stays locked.</p>
        {state?.error && <p className="form-error" role="alert">{state.error}</p>}
        <button className="btn primary" style={{ width: '100%', marginTop: 16 }} disabled={pending}>{pending ? 'Checking…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
