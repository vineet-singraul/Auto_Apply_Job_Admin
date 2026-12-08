import { useEffect, useRef, useState } from 'react';
import { loginWithGoogle, devPasswordLogin } from '../api';

// Admin sirf "Sign in with Google" se. Google Cloud me "Web application" OAuth client chahiye:
// uska Client ID -> VITE_GOOGLE_CLIENT_ID (yahan) aur GOOGLE_WEB_CLIENT_ID (backend).
const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
const GSI_SRC = 'https://accounts.google.com/gsi/client';

function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let s = document.querySelector(`script[src="${GSI_SRC}"]`);
    if (!s) { s = document.createElement('script'); s.src = GSI_SRC; s.async = true; document.head.appendChild(s); }
    s.addEventListener('load', () => resolve(), { once: true });
    s.addEventListener('error', () => reject(new Error('Could not load Google Sign-In. Check your internet and reload.')), { once: true });
  });
}

export default function Login() {
  const btn = useRef(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID) { setErr('Google sign-in is not set up (VITE_GOOGLE_CLIENT_ID is missing).'); return; }
    let alive = true;
    loadGsi().then(() => {
      if (!alive || !btn.current) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        auto_select: false,
        callback: async ({ credential }) => {
          setBusy(true); setErr('');
          try { await loginWithGoogle(credential); location.reload(); }
          catch (x) { setErr(x.message); setBusy(false); }
        },
      });
      window.google.accounts.id.renderButton(btn.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', width: 280 });
    }).catch((x) => alive && setErr(x.message));
    return () => { alive = false; };
  }, []);

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="brand-logo">AI</div>
        <div>
          <h1>Admin sign in</h1>
          <p>Job Apply AI control panel</p>
        </div>
        {err && <div className="alert alert-danger">{err}</div>}
        <div style={{ display: 'flex', justifyContent: 'center', minHeight: 44, opacity: busy ? 0.5 : 1, pointerEvents: busy ? 'none' : 'auto' }} ref={btn} />
        {busy && <p style={{ textAlign: 'center', margin: 0 }}>Signing in...</p>}
        <p style={{ textAlign: 'center', margin: 0, fontSize: 12, opacity: 0.6 }}>Only the admin Google account can sign in.</p>
        {import.meta.env.DEV && <DevLogin onError={setErr} />}
      </div>
    </div>
  );
}

// Sirf local "npm run dev" me dikhta hai (production build me ye code hata diya jaata hai)
function DevLogin({ onError }) {
  const [f, setF] = useState({ email: '', password: '' });
  const submit = async (e) => {
    e.preventDefault();
    try { await devPasswordLogin(f.email, f.password); location.reload(); } catch (x) { onError(x.message); }
  };
  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 8, borderTop: '1px dashed rgba(255,255,255,.2)', paddingTop: 12 }}>
      <small style={{ opacity: 0.6 }}>Local test server only</small>
      <input className="input" type="email" placeholder="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      <input className="input" type="password" placeholder="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      <button className="btn btn-ghost" type="submit">Dev sign in</button>
    </form>
  );
}
