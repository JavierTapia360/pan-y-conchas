'use client';

import { useEffect, useState, type SubmitEvent } from 'react';
import { adminFetch, useAdminIdentity } from '@/components/admin-access';

const endpoint = '/.netlify/functions/admin-storefront-access';

type AccessStatus = {
  configured: boolean;
  version: string | null;
  updatedAt: string | null;
};

const messages: Record<string, string> = {
  invalid_code: 'Usa entre 4 y 32 dígitos.',
  same_code: 'Escribe un código distinto del que está activo.',
  access_conflict:
    'El código cambió en otra sesión. Revisa el estado actualizado antes de volver a guardar.',
  access_unavailable: 'No se pudo guardar el código. Inténtalo de nuevo.',
};

async function loadStatus(signal?: AbortSignal): Promise<AccessStatus> {
  const response = await adminFetch(endpoint, { signal });
  if (!response.ok) throw new Error('access_unavailable');
  return response.json();
}

export function AdminStorefrontAccess({
  onBusyChange,
}: {
  onBusyChange: (busy: boolean) => void;
}) {
  const identity = useAdminIdentity();
  const [status, setStatus] = useState<AccessStatus | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [updatedCode, setUpdatedCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void loadStatus(controller.signal)
      .then(setStatus)
      .catch(() => {
        if (!controller.signal.aborted)
          setError(
            'No se pudo consultar el código de la tienda. Recarga para intentarlo de nuevo.',
          );
      });
    return () => controller.abort();
  }, []);

  async function save(mode: 'manual' | 'generate') {
    if (!status || !identity || busy) return;
    if (mode === 'manual' && !/^[0-9]{4,32}$/.test(manualCode)) {
      setError(messages.invalid_code);
      return;
    }
    setBusy(true);
    onBusyChange(true);
    setError('');
    setUpdatedCode('');
    try {
      const response = await adminFetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': identity.csrf,
        },
        body: JSON.stringify({
          version: status.version,
          mode,
          ...(mode === 'manual' ? { code: manualCode } : {}),
        }),
      });
      if (!response.ok) {
        const { error } = (await response.json()) as { error?: string };
        setError(messages[error ?? ''] ?? messages.access_unavailable);
        if (response.status === 409) {
          setStatus(null);
          setStatus(await loadStatus());
        }
        return;
      }
      const { code, ...nextStatus } =
        (await response.json()) as AccessStatus & { code: string };
      setStatus(nextStatus);
      setManualCode('');
      setUpdatedCode(code);
    } catch {
      setError(messages.access_unavailable);
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void save('manual');
  }

  return (
    <section className="admin-wax-card admin-storefront-access">
      <h2>Código de la tienda</h2>
      <p>
        Comparte el código con quienes podrán entrar. El código sigue activo
        hasta que lo cambies. Al guardar uno nuevo, los visitantes tendrán que
        volver a ingresar.
      </p>
      {status ? (
        <p>
          <strong>
            {status.configured ? 'Código activo' : 'Pendiente de configurar'}
          </strong>
          {status.updatedAt
            ? ` · Actualizado el ${new Date(status.updatedAt).toLocaleString('es-MX')}`
            : null}
        </p>
      ) : !error ? (
        <output>Cargando estado…</output>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
      <form onSubmit={submit}>
        <label htmlFor="storefront-new-code">Nuevo código</label>
        <input
          id="storefront-new-code"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{4,32}"
          minLength={4}
          maxLength={32}
          required
          value={manualCode}
          onChange={(event) => setManualCode(event.target.value)}
          disabled={!status || busy}
          aria-describedby="storefront-code-format"
        />
        <small id="storefront-code-format">De 4 a 32 dígitos.</small>
        <div className="admin-storefront-actions">
          <button
            className="admin-primary-button"
            type="submit"
            disabled={!status || busy}
          >
            Guardar código
          </button>
          <button
            className="admin-secondary-button"
            type="button"
            disabled={!status || busy}
            onClick={() => void save('generate')}
          >
            Generar y activar
          </button>
        </div>
      </form>
      {busy ? <output>Guardando…</output> : null}
      {updatedCode ? (
        <output className="admin-storefront-result">
          Código activo <strong>{updatedCode}</strong>
        </output>
      ) : null}
    </section>
  );
}
