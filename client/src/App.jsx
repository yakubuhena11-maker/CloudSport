import { useEffect, useState } from 'react';
import FixtureCard from './components/FixtureCard.jsx';

const API_BASE = import.meta.env.VITE_API_BASE || 'https://cloudsport.onrender.com';

function authHeaders() {
  const token = localStorage.getItem('cloudsport_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function api(path, options = {}) {
  const response = await fetch(API_BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = new Error(data?.error || 'Request failed');
    error.status = response.status;
    throw error;
  }
  return data;
}

function Field({ label, ...props }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink">{label}</span>
      <input
        {...props}
        className="w-full rounded-lg border border-ink/15 bg-white px-3 py-3 text-base text-ink outline-none focus:border-steel"
      />
    </label>
  );
}

function AuthPage({ mode, setMode, setUser }) {
  const resetToken = window.location.hash.startsWith('#reset-password=')
    ? window.location.hash.slice('#reset-password='.length)
    : '';
  const [form, setForm] = useState(resetToken ? { token: resetToken } : {});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (mode === 'register') {
        await api('/api/auth/register', { method: 'POST', body: JSON.stringify(form) });
        setMessage('Account created. Check email for verification instructions.');
        setMode('login');
      } else if (mode === 'login') {
        const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify(form) });
        localStorage.setItem('cloudsport_token', data.token);
        setUser(data.user);
      } else if (mode === 'reset-request') {
        await api('/api/auth/password-reset/request', { method: 'POST', body: JSON.stringify({ email: form.email }) });
        setMessage('If the account exists, reset instructions have been sent.');
      } else if (mode === 'reset-confirm') {
        await api('/api/auth/password-reset/confirm', { method: 'POST', body: JSON.stringify(form) });
        setMessage('Password reset. You can now sign in.');
        setMode('login');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const title = {
    register: 'Create account',
    login: 'Sign in',
    'reset-request': 'Reset password',
    'reset-confirm': 'Choose a new password',
  }[mode];

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-10 sm:px-6">
      <h1 className="mb-2 font-display text-3xl text-ink">CloudSport</h1>
      <p className="mb-8 text-sm text-ink/60">Analytical sports predictions</p>
      <form onSubmit={submit} className="space-y-4 rounded-card border border-ink/10 bg-surface p-5 shadow-sm">
        <h2 className="font-display text-2xl text-ink">{title}</h2>
        {(mode === 'register' || mode === 'login') && (
          <Field label="Email" name="email" type="email" autoComplete="email" required onChange={update} />
        )}
        {(mode === 'register' || mode === 'login') && (
          <Field label="Password" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 12 : 1} onChange={update} />
        )}
        {mode === 'register' && (
          <Field label="Display name" name="displayName" autoComplete="name" onChange={update} />
        )}
        {mode === 'reset-request' && (
          <Field label="Email" name="email" type="email" autoComplete="email" required onChange={update} />
        )}
        {mode === 'reset-confirm' && (
          <>
            <Field label="Reset token" name="token" required value={form.token || ''} onChange={update} />
            <Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={12} onChange={update} />
          </>
        )}
        {error && <p className="text-sm text-storm">{error}</p>}
        {message && <p className="text-sm text-steel">{message}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-ink px-4 py-3 font-medium text-white disabled:opacity-60">
          {busy ? 'Please wait...' : title}
        </button>
        {mode !== 'login' && (
          <button type="button" onClick={() => setMode('login')} className="w-full text-sm text-steel">
            Back to sign in
          </button>
        )}
        {mode === 'login' && (
          <div className="flex justify-between text-sm">
            <button type="button" onClick={() => setMode('register')} className="text-steel">Create account</button>
            <button type="button" onClick={() => setMode('reset-request')} className="text-steel">Forgot password?</button>
          </div>
        )}
      </form>
    </main>
  );
}

export default function App() {
  const [fixtures, setFixtures] = useState([]);
  const [predictions, setPredictions] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('login');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({});
  const [accountMessage, setAccountMessage] = useState('');
  const [accountError, setAccountError] = useState('');
  const [availableCredits, setAvailableCredits] = useState(0);
  const [predictionPrice, setPredictionPrice] = useState(null);
  const [busyFixtureId, setBusyFixtureId] = useState(null);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentError, setPaymentError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('cloudsport_token');
    if (token) {
      api('/api/auth/me')
        .then((data) => {
          if (data.user?.email_verified) setUser(data.user);
          else localStorage.removeItem('cloudsport_token');
        })
        .catch(() => localStorage.removeItem('cloudsport_token'));
    }
  }, []);

  useEffect(() => {
    if (window.location.hash.startsWith('#verify-email=')) {
      const token = window.location.hash.slice('#verify-email='.length);
      api('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) })
        .then(() => setAccountMessage('Email verified.'))
        .catch((err) => setAccountError(err.message));
    }
    if (window.location.hash.startsWith('#reset-password=')) {
      setMode('reset-confirm');
    }
  }, []);

  useEffect(() => {
    if (user) loadFixtures();
  }, [user]);

  useEffect(() => {
    if (!user || new URLSearchParams(window.location.search).has('reference')) return;
    api('/api/payments/credits')
      .then((data) => {
        setAvailableCredits(data.availableCredits);
        setPredictionPrice(data.priceNgn);
      })
      .catch((err) => setPaymentError(err.message));
  }, [user]);

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('reference');
    if (!user || !reference) return;

    let active = true;
    (async () => {
      setPaymentMessage('Verifying your Paystack payment...');
      setPaymentError('');
      try {
        const payment = await api('/api/payments/verify', {
          method: 'POST',
          body: JSON.stringify({ reference }),
        });
        if (!active) return;
        setAvailableCredits(payment.availableCredits);
        setPredictionPrice(payment.priceNgn);

        const pendingFixture = localStorage.getItem('cloudsport_pending_fixture');
        if (pendingFixture) {
          await requestPrediction(JSON.parse(pendingFixture));
        } else {
          setPaymentMessage('Payment verified. Your prediction credit is ready.');
        }

        const callbackUrl = new URL(window.location.href);
        callbackUrl.searchParams.delete('reference');
        callbackUrl.searchParams.delete('trxref');
        callbackUrl.searchParams.delete('payment');
        window.history.replaceState({}, '', callbackUrl.pathname + callbackUrl.search + callbackUrl.hash);
      } catch (err) {
        if (active) {
          setPaymentMessage('');
          try {
            const credits = await api('/api/payments/credits');
            if (active) {
              setAvailableCredits(credits.availableCredits);
              setPredictionPrice(credits.priceNgn);
              setPaymentError(err.message || 'Could not verify Paystack payment');
            }
          } catch (creditsError) {
            if (active) {
              setPaymentError(
                `${err.message || 'Could not verify Paystack payment'}; ${creditsError.message}`
              );
            }
          }
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  async function loadFixtures() {
    try {
      setLoading(true);
      const data = await api('/api/fixtures');
      const list = data.fixtures || [];
      setFixtures(list);
      setLoading(false);
    } catch (err) {
      setError(err.message || 'Could not load fixtures');
      setLoading(false);
    }
  }

  async function startCheckout(fixture) {
    localStorage.setItem('cloudsport_pending_fixture', JSON.stringify(fixture));
    setPaymentError('');
    setPaymentMessage('');
    try {
      const checkout = await api('/api/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      window.location.assign(checkout.authorizationUrl);
    } catch (err) {
      setPaymentError(err.message || 'Could not start payment');
    }
  }

  async function requestPrediction(fixture) {
    setBusyFixtureId(fixture.fixtureId);
    setPaymentError('');
    try {
      const data = await api('/api/predictions', {
        method: 'POST',
        body: JSON.stringify({ fixture }),
      });
      setPredictions((prev) => ({ ...prev, [fixture.fixtureId]: data.prediction }));
      setAvailableCredits((credits) => Math.max(0, credits - 1));
      localStorage.removeItem('cloudsport_pending_fixture');
      setPaymentMessage('');
    } catch (err) {
      if (err.status === 402) {
        await startCheckout(fixture);
      } else if (err.status === 502) {
        setPaymentError('Prediction failed. Your paid credit is still available; retry this match.');
      } else {
        setPaymentError(err.message || 'Could not generate prediction');
      }
    } finally {
      setBusyFixtureId(null);
    }
  }

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // Local logout still protects the browser session.
    }
    localStorage.removeItem('cloudsport_token');
    setUser(null);
  }

  async function changePassword(event) {
    event.preventDefault();
    setAccountError('');
    setAccountMessage('');
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(passwordForm),
      });
      setAccountMessage('Password changed. Please sign in again.');
      setShowChangePassword(false);
      localStorage.removeItem('cloudsport_token');
      setUser(null);
    } catch (err) {
      setAccountError(err.message);
    }
  }

  if (!user || user.email_verified !== true) {
    return <AuthPage mode={mode} setMode={setMode} setUser={setUser} />;
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl text-ink">CloudSport</h1>
          <p className="text-sm text-ink/60">{user.email}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowChangePassword(true)} className="rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink">Password</button>
          <button onClick={logout} className="rounded-lg border border-ink/15 px-3 py-2 text-sm text-ink">Sign out</button>
        </div>
      </header>
      {showChangePassword && (
        <form onSubmit={changePassword} className="mb-6 grid gap-3 rounded-card border border-ink/10 bg-surface p-4 sm:grid-cols-3">
          <Field label="Current password" name="currentPassword" type="password" required onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} />
          <Field label="New password" name="newPassword" type="password" required minLength={12} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} />
          <button className="self-end rounded-lg bg-ink px-4 py-3 text-sm font-medium text-white">Change password</button>
        </form>
      )}
      {accountError && <p className="mb-4 text-sm text-storm">{accountError}</p>}
      {accountMessage && <p className="mb-4 text-sm text-steel">{accountMessage}</p>}
      <p className="mb-4 text-sm text-ink/60">
        Prediction credits: {availableCredits}
        {predictionPrice !== null && ` · ₦${predictionPrice.toLocaleString('en-NG')} per prediction`}
      </p>
      {paymentError && <p className="mb-4 text-sm text-storm">{paymentError}</p>}
      {paymentMessage && <p className="mb-4 text-sm text-steel">{paymentMessage}</p>}
      {loading && <p className="text-sm text-ink/60">Loading fixtures...</p>}
      {error && <p className="text-sm text-storm">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {fixtures.slice(0, 6).map((fixture) => {
          const prediction = predictions[fixture.fixtureId];
          return prediction ? (
            <FixtureCard key={fixture.fixtureId} fixture={fixture} prediction={prediction} />
          ) : (
            <div key={fixture.fixtureId} className="rounded-card border border-ink/10 bg-surface p-4">
              <p className="text-sm text-ink/70">{fixture.homeTeam.name} vs {fixture.awayTeam.name}</p>
              <button
                type="button"
                disabled={busyFixtureId === fixture.fixtureId || predictionPrice === null}
                onClick={() => requestPrediction(fixture)}
                className="mt-3 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {busyFixtureId === fixture.fixtureId
                  ? 'Working...'
                  : availableCredits > 0
                    ? 'Generate prediction'
                    : `Pay ₦${predictionPrice ?? '...'} & predict`}
              </button>
            </div>
          );
        })}
      </div>
    </main>
  );
}
