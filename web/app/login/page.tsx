'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function Login() {
  const [setup, setSetup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/version').then((v) => setSetup(v.setup_required)).catch((e) => setError(e.message));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      if (setup) await api('/auth/setup', 'POST', values);
      const result = await api('/auth/login', 'POST', { username: values.username, password: values.password });
      if (!result.user) throw new Error('Esta conta usa verificação em duas etapas, que este app ainda não suporta.');
      location.assign('/');
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <h1>{setup ? 'Criar administrador' : 'Entrar'}</h1>
      <form onSubmit={submit} style={{ marginTop: '1.5rem' }}>
        <label>Usuário<input name="username" required autoCapitalize="none" autoComplete="username" /></label>
        {setup && <label>Nome<input name="display_name" required /></label>}
        <label>Senha<input name="password" type="password" required minLength={setup ? 8 : undefined} autoComplete={setup ? 'new-password' : 'current-password'} /></label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{setup ? 'Criar e entrar' : 'Entrar'}</button>
      </form>
    </main>
  );
}
