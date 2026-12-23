'use client';
import { PromotionArtwork } from '@/components/promotion-artwork';
import { useEffect, useState } from 'react';
import { ImagePlus, Save, RotateCcw, Truck } from 'lucide-react';
import {
  getBundlePresentationLabel,
  type PromotionSettings,
} from '@/data/promotion';
import type { Product } from '@/data/products';
import {
  currentCommerceCatalog,
  fetchCommerceCatalog,
} from '@/lib/commerce-store';
import { isPromotionComponentsAvailable } from '@/data/catalog-cart';
import { AdminMoneyInput } from '@/components/admin-money-input';
import { AdminMediaUpload } from '@/components/admin-media-upload';
import { AdminAvailabilityControl } from '@/components/admin-availability-control';
import {
  discardChanges,
  useAdminInteractions,
} from '@/components/admin-interactions';
type Props = {
  promotions: readonly PromotionSettings[];
  products: Product[];
  onSave: (value: PromotionSettings, version: number) => Promise<void>;
  versionFor: (slug: string) => number;
  onPending: (dirty: boolean, busy: boolean) => void;
};
export function AdminPromotionEditor({
  promotions,
  products,
  onSave,
  versionFor,
  onPending,
}: Props) {
  const { confirm } = useAdminInteractions();
  const [uploading, setUploading] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [selected, setSelected] = useState(promotions[0].slug);
  const [draft, setDraft] = useState(() => structuredClone(promotions[0]));
  const [version, setVersion] = useState(() => versionFor(promotions[0].slug));
  const [resetKey, setResetKey] = useState(0);
  const [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  useEffect(
    () => onPending(dirty, busy || uploading || reloading),
    [dirty, busy, uploading, reloading, onPending],
  );
  const patch = (changes: Partial<PromotionSettings>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setDirty(true);
    setError('');
    setNotice('');
  };
  async function choose(slug: string) {
    if (busy || uploading || reloading || slug === selected) return;
    if (dirty && !(await confirm(discardChanges))) return;
    const next = promotions.find((p) => p.slug === slug)!;
    setSelected(slug);
    setDraft(structuredClone(next));
    setVersion(versionFor(slug));
    setDirty(false);
    setError('');
    setNotice('');
  }
  async function reset() {
    if (dirty && !(await confirm(discardChanges))) return;
    if (busy || uploading || reloading) return;
    setReloading(true);
    try {
      await fetchCommerceCatalog();
    } catch {
      setError(
        'No se pudo recargar. Comprueba la conexión e inténtalo otra vez.',
      );
      setReloading(false);
      return;
    }
    setReloading(false);
    const next = currentCommerceCatalog().promotions.find(
      (p) => p.slug === selected,
    )!;
    setDraft(structuredClone(next));
    setVersion(versionFor(selected));
    setDirty(false);
    setError('');
    setResetKey((v) => v + 1);
    setNotice('Se cargó la última versión guardada.');
  }
  const componentsAvailable = isPromotionComponentsAvailable(draft, products);
  const stateFor = (promotion: PromotionSettings) =>
    !promotion.active
      ? 'Pausada'
      : promotion.hidden
        ? 'Oculta'
        : !promotion.available ||
            !isPromotionComponentsAvailable(promotion, products)
          ? 'SOLD OUT'
          : 'Disponible';
  const state = stateFor(draft);
  return (
    <section className="admin-promotions-workspace">
      <div className="admin-promotion-selector" aria-label="Elegir promoción">
        {promotions.map((p, index) => (
          <button
            type="button"
            aria-pressed={p.slug === selected}
            key={p.slug}
            disabled={busy || uploading || reloading}
            onClick={() => void choose(p.slug)}
          >
            <PromotionArtwork promotion={p} alt="" sizes="60px" />
            <span>
              <small>Paquete {index + 1}</small>
              <strong>{p.names.es}</strong>
              <b>${(p.priceCents / 100).toFixed(2)} USD</b>
              <small className="admin-promotion-stock" data-state={stateFor(p)}>
                {stateFor(p)}
              </small>
            </span>
          </button>
        ))}
      </div>
      <form
        className="admin-promotion-card"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy || uploading || reloading || !dirty) return;
          if (
            !Number.isInteger(draft.priceCents) ||
            draft.priceCents <= 0 ||
            draft.priceCents > 10000000
          ) {
            setError(
              'Introduce un precio mayor que cero y de hasta $100,000.00 USD.',
            );
            return;
          }
          setBusy(true);
          setError('');
          setNotice('');

          try {
            await onSave(draft, version);
            setVersion(versionFor(selected));
            setDirty(false);
            setNotice(
              'Promoción guardada. Los cambios ya se aplican en la tienda.',
            );
          } catch (e) {
            setError(
              e instanceof Error && e.message === 'version_conflict'
                ? 'Esta promoción cambió en otra sesión. Recarga la versión guardada antes de volver a editar.'
                : 'No se pudo guardar. Tus cambios siguen aquí; comprueba la conexión e inténtalo otra vez.',
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <header className="admin-editor-head">
          <div>
            <p>Editar promoción</p>
            <h2>{promotions.find((p) => p.slug === selected)?.names.es}</h2>
          </div>
          <span className="admin-status-pill" data-state={state}>
            {state}
          </span>
        </header>
        <fieldset
          disabled={busy || uploading || reloading}
          className="admin-editable-content"
        >
          <legend className="sr-only">Datos de la promoción</legend>
          <div className="admin-promotion-layout">
            <aside className="admin-promotion-preview">
              <PromotionArtwork
                promotion={{
                  ...draft,
                  image:
                    draft.image ||
                    promotions.find((p) => p.slug === selected)!.image,
                }}
                alt={`Vista previa de ${draft.names.es}`}
                sizes="(max-width:760px) 90vw,40vw"
              />
              <p>
                Vista previa del arte. Cambiar el precio no modifica los números
                impresos en la imagen.
              </p>
              <AdminMediaUpload
                disabled={busy || uploading || reloading}
                onBusyChange={(value) => {
                  setUploading(value);
                }}
                onUploaded={(url) => patch({ image: url, gallery: undefined })}
              />
              <details className="admin-advanced">
                <summary>
                  <ImagePlus size={16} /> Usar otra URL de imagen
                </summary>
                <label>
                  URL de la imagen
                  <input
                    value={draft.image}
                    required
                    onChange={(event) =>
                      patch({ image: event.target.value, gallery: undefined })
                    }
                  />
                </label>
              </details>
            </aside>
            <div className="admin-promotion-fields">
              <section className="admin-form-group">
                <h3>Precio y publicación</h3>
                <AdminAvailabilityControl
                  label="Disponibilidad del paquete"
                  available={draft.available && componentsAvailable}
                  onChange={(available) =>
                    patch({
                      available,
                      active: true,
                      inventorySource: 'package',
                      ...(available &&
                      draft.stock !== undefined &&
                      (draft.remainingStock ?? draft.stock) <= 0
                        ? {
                            stock: Math.max(1, draft.stock),
                            remainingStock: Math.max(1, draft.stock),
                            stockUpdatedAt: new Date().toISOString(),
                          }
                        : {}),
                    })
                  }
                />
                <p className="admin-field-help">
                  Elige Disponible o SOLD OUT y pulsa Guardar promoción. El
                  estado de este paquete se controla por separado del stock de
                  las variedades individuales.
                </p>
                <div className="admin-promotion-price">
                  <label htmlFor="admin-promo-price">
                    Precio del paquete · USD
                    <AdminMoneyInput
                      id="admin-promo-price"
                      key={selected + ':' + version + ':' + resetKey}
                      cents={draft.priceCents}
                      required
                      onChange={(value) => patch({ priceCents: value ?? 0 })}
                    />
                  </label>
                  <span>
                    <Truck size={16} />{' '}
                    {draft.shippingIncluded
                      ? 'Envío gratis'
                      : 'Envío estándar: $17 USD'}
                  </span>
                </div>
                <div className="admin-promotion-inventory">
                  <label>
                    <input
                      type="checkbox"
                      checked={draft.shippingIncluded}
                      onChange={(event) =>
                        patch({ shippingIncluded: event.target.checked })
                      }
                    />
                    Envío gratis para este paquete
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={draft.stock !== undefined}
                      onChange={(event) =>
                        patch(
                          event.target.checked
                            ? {
                                stock: 1,
                                remainingStock: 1,
                                stockUpdatedAt: new Date().toISOString(),
                              }
                            : {
                                stock: undefined,
                                remainingStock: undefined,
                                stockUpdatedAt: undefined,
                              },
                        )
                      }
                    />
                    Limitar existencias del paquete
                  </label>
                  {draft.stock !== undefined ? (
                    <label>
                      Existencias disponibles
                      <input
                        type="number"
                        min="0"
                        max="1000000"
                        step="1"
                        inputMode="numeric"
                        value={draft.remainingStock ?? draft.stock}
                        onChange={(event) => {
                          const stock = Number(event.target.value);
                          if (
                            Number.isInteger(stock) &&
                            stock >= 0 &&
                            stock <= 1000000
                          )
                            patch({
                              stock,
                              remainingStock: stock,
                              stockUpdatedAt: new Date().toISOString(),
                            });
                        }}
                      />
                      <small>
                        Los pedidos en pago reservan unidades; las ventas
                        confirmadas las consumen. Editar las existencias repone
                        el stock y vence los enlaces de pago anteriores sin
                        cobrar ni reembolsar.
                      </small>
                    </label>
                  ) : null}
                </div>
                <div className="admin-toggle-list">
                  <label htmlFor="admin-promo-active">
                    <input
                      id="admin-promo-active"
                      type="checkbox"
                      checked={draft.active}
                      onChange={(e) => patch({ active: e.target.checked })}
                    />
                    <span>
                      Promoción activa
                      <small>Desactívala para pausar el paquete.</small>
                    </span>
                  </label>
                  <label htmlFor="admin-promo-hidden">
                    <input
                      id="admin-promo-hidden"
                      type="checkbox"
                      checked={!draft.hidden}
                      onChange={(e) => patch({ hidden: !e.target.checked })}
                    />
                    <span>
                      Mostrar en la tienda
                      <small>
                        Controla si aparece en las secciones de promociones.
                      </small>
                    </span>
                  </label>
                </div>
                {!componentsAvailable ? (
                  <p className="admin-inline-warning">
                    {draft.stock !== undefined &&
                    (draft.remainingStock ?? draft.stock) <= 0
                      ? 'No hay unidades libres: pueden estar reservadas en un pago o vendidas. Revisa los pedidos antes de reponer existencias.'
                      : 'Este paquete está vinculado a variedades agotadas. Para vender paquetes que ya tengas preparados, elige Disponible y guarda la promoción.'}
                  </p>
                ) : null}
              </section>
              <section className="admin-form-group">
                <h3>Contenido del paquete</h3>
                <ul className="admin-bundle-contents">
                  {draft.includedVarieties?.map((variety) => (
                    <li key={variety.slug}>
                      {products.find((product) => product.slug === variety.slug)
                        ?.name || variety.name}
                    </li>
                  ))}
                  {draft.components.map((c) => (
                    <li key={c.slug}>
                      {c.quantity} ×{' '}
                      {products.find((p) => p.slug === c.slug)?.name || c.slug}{' '}
                      · {getBundlePresentationLabel(c.presentation)}
                    </li>
                  ))}
                </ul>
              </section>
              <section className="admin-form-group">
                <h3>Textos de la tienda</h3>
                {(['es', 'en'] as const).map((locale) => (
                  <fieldset className="admin-language-group" key={locale}>
                    <legend>{locale === 'es' ? 'Español' : 'Inglés'}</legend>
                    <label>
                      Nombre
                      <input
                        required
                        maxLength={120}
                        value={draft.names[locale]}
                        onChange={(e) =>
                          patch({
                            names: { ...draft.names, [locale]: e.target.value },
                          })
                        }
                      />
                    </label>
                    <label>
                      Descripción
                      <textarea
                        required
                        rows={3}
                        maxLength={5000}
                        value={draft.descriptions[locale]}
                        onChange={(e) =>
                          patch({
                            descriptions: {
                              ...draft.descriptions,
                              [locale]: e.target.value,
                            },
                          })
                        }
                      />
                    </label>
                  </fieldset>
                ))}
              </section>
            </div>
          </div>
        </fieldset>
        <footer className="admin-editor-actions">
          <div aria-live="polite">
            {error ? (
              <p role="alert" className="admin-form-error">
                {error}
              </p>
            ) : notice ? (
              <output className="admin-form-success">{notice}</output>
            ) : (
              <p>
                {dirty
                  ? 'Tienes cambios sin guardar.'
                  : 'Estás viendo la versión guardada.'}
              </p>
            )}
          </div>
          <div>
            <button
              className="admin-secondary-button"
              type="button"
              disabled={busy || uploading || reloading}
              onClick={() => void reset()}
            >
              <RotateCcw size={16} />
              {reloading ? 'Recargando…' : 'Recargar guardado'}
            </button>
            <button
              className="admin-primary-button"
              type="submit"
              disabled={busy || uploading || reloading || !dirty}
            >
              <Save size={16} />
              {uploading
                ? 'Subiendo foto…'
                : busy
                  ? 'Guardando…'
                  : 'Guardar promoción'}
            </button>
          </div>
        </footer>
      </form>
    </section>
  );
}
