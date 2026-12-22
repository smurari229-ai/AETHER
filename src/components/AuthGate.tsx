import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { authClient } from '../auth';

type SessionUser = { id: string; email: string; name?: string };
type SessionResult = { data?: { session?: unknown; user?: SessionUser | null }; error?: { message?: string } | null };

export function AuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    authClient.getSession()
      .then((result: SessionResult) => {
        if (active && result.data?.session && result.data.user) setUser(result.data.user);
      })
      .catch(() => {
        if (active) setError('Authentication service is temporarily unavailable. Please try again.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name: name.trim() || email.split('@')[0], email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password });
      if (result.error) throw new Error(result.error.message || 'Unable to authenticate.');
      const session = await authClient.getSession() as SessionResult;
      if (session.data?.session && session.data.user) setUser(session.data.user);
      else if (isSignUp) setError('Account created. Please sign in to continue.');
      else setError('Sign-in completed but no active session was returned. Please retry.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await authClient.signOut();
      setUser(null);
    } catch {
      setError('Sign-out failed. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="min-h-screen bg-[#03060c] text-cyan-300 flex items-center justify-center font-mono text-sm">AUTHENTICATING AETHER SESSION…</div>;

  if (!user) return (
    <main className="min-h-screen bg-[#03060c] text-slate-100 flex items-center justify-center p-5">
      <section className="w-full max-w-md border border-cyan-500/30 bg-[#07111d] p-6 shadow-2xl shadow-cyan-950/30">
        <div className="text-[10px] tracking-[0.35em] text-cyan-400 font-mono mb-3">AETHER // SECURE ACCESS</div>
        <h1 className="text-3xl font-semibold tracking-[0.16em] text-white">AETHER</h1>
        <p className="text-sm text-slate-400 mt-2 mb-6">Sign in to your personal command workspace.</p>
        <form onSubmit={submit} className="space-y-3">
          {isSignUp && <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" autoComplete="name" className="w-full bg-slate-950 border border-slate-700 px-3 py-3 text-sm outline-none focus:border-cyan-400" />}
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" autoComplete="email" required className="w-full bg-slate-950 border border-slate-700 px-3 py-3 text-sm outline-none focus:border-cyan-400" />
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password (8+ characters)" autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={8} required className="w-full bg-slate-950 border border-slate-700 px-3 py-3 text-sm outline-none focus:border-cyan-400" />
          {error && <p role="alert" className="border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">{error}</p>}
          <button disabled={busy} className="w-full bg-cyan-400 text-slate-950 py-3 font-semibold text-sm tracking-wider disabled:opacity-50">{busy ? 'PLEASE WAIT…' : isSignUp ? 'CREATE ACCOUNT' : 'SIGN IN'}</button>
        </form>
        <button type="button" disabled={busy} onClick={() => { setIsSignUp(v => !v); setError(''); }} className="mt-5 text-xs text-cyan-300 hover:text-cyan-100">
          {isSignUp ? 'Already have an account? Sign in' : 'New to AETHER? Create an account'}
        </button>
        <p className="mt-6 border-t border-slate-800 pt-4 text-[10px] leading-5 text-slate-500">Your account is secured by Neon Managed Authentication. Never share your password or verification codes.</p>
      </section>
    </main>
  );

  return (
    <>
      <div className="fixed z-[100] top-2 right-2 flex items-center gap-2 border border-cyan-500/30 bg-[#06101c]/95 px-3 py-2 text-[11px] text-cyan-100 shadow-lg">
        <span className="max-w-[140px] truncate">{user.email}</span>
        <button type="button" onClick={signOut} disabled={busy} className="border-l border-slate-700 pl-2 text-cyan-300 hover:text-white disabled:opacity-50">Sign out</button>
      </div>
      {children}
    </>
  );
}
