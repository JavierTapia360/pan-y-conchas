'use client';
import Image from 'next/image';
import Link from '@/components/static-link';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  type SubmitEvent,
} from 'react';
import { LockKeyhole, LogOut } from 'lucide-react';
import {
  useAdminInteractions,
  discardChanges,
} from '@/components/admin-interactions';
import { assets } from '@/data/assets';
type AdminIdentity = { email: string; csrf: string };
const Auth = createContext<AdminIdentity | null>(null);
export function useAdminIdentity() {
  const value = useContext(Auth);
  if (!value) throw new Error('Admin access required');
  return value;
}
export function AdminAccess({ children }: { children: ReactNode }) {
  const guard = useAdminInteractions();
  const [identity, setIdentity] = useState<AdminIdentity | null>(null),
    [checking, setChecking] = useState(true),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const check = () => {
      void fetch('/.netlify/functions/admin-session', { cache: 'no-store' })
        .then(async (r) => {
          setIdentity(r.ok ? await r.json() : null);
          if (r.status === 503)
            setError('El acceso privado todavía no está configurado.');
          setChecking(false);
        })
        .catch(() => {
          setIdentity(null);
          setChecking(false);
          setError('No se pudo conectar con el servidor.');
        });
    };
    check();
    const invalidate = () => {
      setIdentity(null);
      setPassword('');
      setError('La sesión terminó. Vuelve a ingresar.');
    };
    window.addEventListener('cf-admin-unauthorized', invalidate);
    window.addEventListener('pageshow', check);
    return () => {
      window.removeEventListener('cf-admin-unauthorized', invalidate);
      window.removeEventListener('pageshow', check);
    };
  }, []);
  async function login(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/.netlify/functions/admin-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json()) as AdminIdentity;
      if (!response.ok)
        throw new Error(
          response.status === 429
            ? 'Demasiados intentos. Espera 15 minutos.'
            : response.status === 503
              ? 'El acceso privado no está disponible.'
              : 'La contraseña no es correcta.',
        );
      setIdentity(result);
      setPassword('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión.');
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    if (!identity) return;
    if (guard.getPending().busy) {
      setError('Espera a que termine el guardado.');
      return;
    }
    if (guard.getPending().dirty && !(await guard.confirm(discardChanges)))
      return;
    setBusy(true);
    try {
      const r = await fetch('/.netlify/functions/admin-session', {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': identity.csrf },
      });
      if (!r.ok && r.status !== 401) throw new Error();
      setIdentity(null);
    } catch {
      setError('No se pudo cerrar la sesión. Inténtalo otra vez.');
    } finally {
      setBusy(false);
    }
  }
  if (checking)
    return (
      <main className="admin-login">
        <output>Verificando acceso privado…</output>
      </main>
    );
  if (!identity)
    return (
      <main className="admin-login">
        <form onSubmit={login}>
          <Image
            src={assets.extras.logo}
            alt="CUATESFARMZ"
            width={130}
            height={130}
          />
          <p className="section-kicker">CUATESFARMZ / PRIVADO</p>
          <h1>Administración</h1>
          <p>Acceso al catálogo y a la gestión de pedidos.</p>
          <label htmlFor="admin-password">Contraseña</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={256}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? <p role="alert">{error}</p> : null}
          <button className="button button-dark" disabled={busy} type="submit">
            <LockKeyhole size={17} aria-hidden="true" />
            {busy ? 'Ingresando…' : 'Ingresar'}
          </button>
          <Link href="/">Volver al sitio</Link>
        </form>
      </main>
    );
  return (
    <Auth.Provider value={identity}>
      <div className="admin-workspace">
        <div className="admin-session-bar">
          <span>Administración · sesión privada</span>
          <button type="button" onClick={logout} disabled={busy}>
            <LogOut size={15} aria-hidden="true" />
            Cerrar sesión
          </button>
          {error ? <span role="alert">{error}</span> : null}
        </div>
        {children}
      </div>
    </Auth.Provider>
  );
}
export async function adminFetch(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, cache: 'no-store' });
  if (response.status === 401)
    window.dispatchEvent(new Event('cf-admin-unauthorized'));
  return response;
}
