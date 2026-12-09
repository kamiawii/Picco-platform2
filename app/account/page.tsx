'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type Mode = 'login' | 'register';

export default function AccountPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [accountType, setAccountType] = useState('personal');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      const response = await fetch(mode === 'register' ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(mode === 'register'
          ? { email, password, username, displayName, accountType }
          : { email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
      setSuccess(mode === 'register' ? 'Your PICCO account is ready!' : 'You are signed in!');
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="account-page">
    <section className="account-card">
      <Link href="/" className="account-brand"><span className="account-symbol">P</span><span>PICCO</span></Link>
      <span className="account-eyebrow">YOUR WORLD, YOUR WAY</span>
      <h1>{mode === 'register' ? 'Join the conversation.' : 'Welcome back.'}</h1>
      <p className="account-intro">{mode === 'register' ? 'Create your account and start sharing what matters.' : 'Sign in to continue to your PICCO community.'}</p>
      <div className="account-tabs">
        <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => {setMode('register');setError('');}}>Create account</button>
        <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => {setMode('login');setError('');}}>Sign in</button>
      </div>
      <form onSubmit={submit} className="account-form">
        {mode === 'register' && <>
          <label>Display name<input autoComplete="name" required maxLength={60} value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="How people will see you"/></label>
          <label>Username<input autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Choose a username"/><small>3–30 characters. Letters, numbers and underscores.</small></label>
          <label>Account type<select value={accountType} onChange={e=>setAccountType(e.target.value)}><option value="personal">Personal</option><option value="creator">Creator</option><option value="business">Business</option></select><small>You can use PICCO with the account type that fits you.</small></label>
        </>}
        <label>Email address<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
        <label>Password<input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={mode === 'register' ? 12 : 1} maxLength={200} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode === 'register' ? 'At least 12 characters' : 'Your password'}/>{mode === 'register' && <small>Use at least 12 characters.</small>}</label>
        {error && <p className="account-error" role="alert">{error}</p>}
        {success && <p className="account-success" role="status">{success}</p>}
        <button className="account-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create my PICCO account' : 'Sign in to PICCO'}</button>
      </form>
      <p className="account-terms">By continuing, you agree to use PICCO respectfully and keep your account secure.</p>
      <Link href="/" className="account-back">← Back to PICCO</Link>
    </section>
    <aside className="account-art"><div className="account-art-mark">P</div><h2>Connect. Create. Discover.</h2><p>A new space for your moments, ideas and community.</p><span>MADE FOR MOMENTS THAT MATTER.</span></aside>
  </main>;
}
