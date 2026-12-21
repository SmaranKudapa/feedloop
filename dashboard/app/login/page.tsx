'use client';

import { useActionState } from 'react';
import { login } from '@/app/actions';
import { Mascot } from '@/components/avatars';

export default function Login() {
  const [state, action, pending] = useActionState(login, { error: null as string | null });
  return (
    <main className="login">
      <div className="login-id"><Mascot size={88} /><span>Feedloop</span></div>
      <form action={action} className="panel">
        <h1 className="sr-only">Sign in</h1>
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
        {state?.error && <p className="form-error" role="alert">{state.error}</p>}
        <button className="btn primary" style={{ width: '100%', marginTop: 16 }} disabled={pending}>{pending ? 'Checking…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
