import { FormEvent, useState } from 'react';
import { api, setToken } from './api';

// An invitation link looks like #/sign-in?token=...; with a token the form sets a password.
const invitationToken = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('token');

export default function SignInPage() {
  const token = invitationToken();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (token) {
        await api('/auth/accept-invitation', { method: 'POST', body: { token, password } });
        window.location.hash = '#/sign-in';
        return;
      }
      const res = await api<{ token: string }>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setToken(res.token);
      window.location.hash = '#/';
    } catch {
      setError(
        token
          ? "We couldn't set your password. Use at least 8 characters, or ask HR for a new invitation."
          : "We couldn't sign you in. Check your details, or ask HR.",
      );
    }
  }

  return (
    <form onSubmit={submit} className="stack form-page" noValidate>
      <h1>{token ? 'Set your password' : 'Sign in'}</h1>
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}
      {!token && (
        <div className="field">
          <label htmlFor="email">Work email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      )}
      <div className="field">
        <label htmlFor="password">{token ? 'New password' : 'Password'}</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <button type="submit" className="btn btn-primary">
        {token ? 'Set password' : 'Sign in'}
      </button>
    </form>
  );
}
