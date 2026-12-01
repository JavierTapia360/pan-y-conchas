'use client';
import { useState } from 'react';
import { Upload } from 'lucide-react';
import { adminFetch, useAdminIdentity } from '@/components/admin-access';
export function AdminMediaUpload({
  onUploaded,
  disabled = false,
  onBusyChange,
}: {
  onUploaded: (url: string) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { csrf } = useAdminIdentity();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <div className="admin-media-upload">
      <label>
        <Upload size={18} aria-hidden="true" />
        {busy ? 'Subiendo foto…' : 'Subir foto desde el dispositivo'}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy || disabled}
          onChange={async (event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            if (!file) return;
            setError('');
            if (file.size > 4194304) {
              setError('El tamaño máximo es 4 MB por foto.');
              input.value = '';
              return;
            }
            setBusy(true);
            onBusyChange?.(true);
            try {
              const r = await adminFetch('/.netlify/functions/catalog-media', {
                method: 'POST',
                headers: { 'Content-Type': file.type, 'X-CSRF-Token': csrf },
                body: file,
              });
              const result = (await r.json()) as { url: string };
              if (!r.ok) throw new Error();
              onUploaded(result.url);
            } catch {
              setError(
                'No se pudo subir la foto. Usa PNG, JPG o WebP de hasta 4 MB.',
              );
            } finally {
              setBusy(false);
              onBusyChange?.(false);
              input.value = '';
            }
          }}
        />
      </label>
      <small>
        PNG, JPG o WebP · máximo 4 MB. La foto se añade al borrador; guarda los
        cambios para mostrarla en la tienda.
      </small>
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}
