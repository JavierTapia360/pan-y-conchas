'use client';

import Image from 'next/image';
import Link from '@/components/static-link';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  ImagePlus,
  Smartphone,
  Star,
  Trash2,
} from 'lucide-react';
import { AdminMoneyInput } from '@/components/admin-money-input';
import { useMemo, useRef } from 'react';
import {
  productPresentationLabels,
  productPresentationOrder,
  type Product,
} from '@/data/products';
import type { MediaLibraryItem } from '@/lib/media-library';
import { AdminMediaUpload } from '@/components/admin-media-upload';

type Props = {
  product: Product;
  media: MediaLibraryItem[];
  saving: boolean;
  dirty: boolean;
  notice: string;
  failed: boolean;
  uploading: boolean;
  onUploadChange: (busy: boolean) => void;
  onReload: () => void;
  onPatch: (patch: Partial<Product>) => void;
  onSave: () => void;
  onCancel: () => void;
};

export function AdminProductEditor({
  product,
  media,
  saving,
  dirty,
  notice,
  failed,
  uploading,
  onUploadChange,
  onReload,
  onPatch,
  onSave,
  onCancel,
}: Props) {
  const images = useMemo(
    () =>
      media.filter(
        (item) => item.kind === 'image' && item.product === product.slug,
      ),
    [media, product.slug],
  );
  const photoOptions = [
    ...new Set(
      [
        ...product.images,
        ...images.map((item) => item.url),
        product.cardImage,
        product.mobileImage,
        product.videoPoster,
      ].filter((value): value is string => Boolean(value)),
    ),
  ];
  const photoLabel = (url: string) => {
    const index = product.images.indexOf(url);
    return index >= 0
      ? `Galería · foto ${index + 1}`
      : `Biblioteca · ${url.split('/').at(-1)}`;
  };
  const selected = new Set(product.images);
  const blocked = saving || uploading;
  const available = Object.values(product.stocks).some((stock) => stock > 0);
  const availableStocks = useRef(
    available ? { ...product.stocks } : { halfOz: 1, oz: 1, qp: 1 },
  );

  function setAvailability(nextAvailable: boolean) {
    if (nextAvailable === available) return;
    if (nextAvailable) {
      const restored = { ...availableStocks.current };
      if (!Object.values(restored).some((stock) => stock > 0)) {
        restored.halfOz = 1;
        restored.oz = 1;
        restored.qp = 1;
      }
      onPatch({ stocks: restored, available: true });
      return;
    }

    if (available) availableStocks.current = { ...product.stocks };
    onPatch({
      stocks: { halfOz: 0, oz: 0, qp: 0 },
      available: false,
    });
  }

  function removeImage(url: string) {
    const next = product.images.filter((item) => item !== url);
    onPatch({
      images: next,
      cardImage: product.cardImage === url ? next[0] : product.cardImage,
      mobileImage:
        product.mobileImage === url ? undefined : product.mobileImage,
      videoPoster: product.videoPoster === url ? next[0] : product.videoPoster,
    });
  }
  function moveImage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= product.images.length) return;
    const next = [...product.images];
    [next[index], next[target]] = [next[target], next[index]];
    onPatch({ images: next });
  }

  return (
    <form
      className={`admin-product-editor accent-${product.accent}`}
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <button
        type="button"
        className="admin-editor-back"
        disabled={blocked}
        onClick={onCancel}
      >
        <ChevronLeft size={16} /> Volver a productos
      </button>
      <header className="admin-editor-head">
        <div>
          <p>EDITAR PRODUCTO / {product.slug}</p>
          <h2>{product.name}</h2>
        </div>
        <Link href={`/flower/${product.slug}`} target="_blank" prefetch={false}>
          Ver producto
        </Link>
      </header>

      <fieldset disabled={blocked} className="admin-editable-content">
        <legend className="sr-only">Editar producto</legend>
        <section className="admin-editor-section admin-product-basics">
          <div className="admin-section-title">
            <span>A</span>
            <div>
              <p>PRODUCTO</p>
              <h3>Información principal</h3>
            </div>
          </div>
          <div className="admin-basic-grid">
            <label>
              <span>Nombre</span>
              <input
                value={product.name}
                required
                onChange={(event) => onPatch({ name: event.target.value })}
              />
            </label>
            <div className="admin-product-flags">
              <label>
                <input
                  type="checkbox"
                  checked={product.featured}
                  onChange={(event) =>
                    onPatch({ featured: event.target.checked })
                  }
                />
                Destacar en el catálogo
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={product.hidden}
                  onChange={(event) =>
                    onPatch({ hidden: event.target.checked })
                  }
                />
                Ocultar en la tienda
              </label>
            </div>
            <label className="wide">
              <span>Descripción en español</span>
              <textarea
                rows={4}
                required
                value={product.description.es}
                onChange={(event) =>
                  onPatch({
                    description: {
                      ...product.description,
                      es: event.target.value,
                    },
                  })
                }
              />
            </label>
            <label className="wide">
              <span>Descripción en inglés</span>
              <textarea
                rows={4}
                required
                value={product.description.en}
                onChange={(event) =>
                  onPatch({
                    description: {
                      ...product.description,
                      en: event.target.value,
                    },
                  })
                }
              />
            </label>
          </div>
        </section>

        <section className="admin-editor-section">
          <div className="admin-section-title">
            <span>B</span>
            <div>
              <p>ESTADO Y PRECIOS</p>
              <h3>Precios y existencias</h3>
            </div>
          </div>
          <fieldset className="admin-availability-control">
            <legend>Estado del producto</legend>
            <button
              type="button"
              className={available ? 'active available' : ''}
              aria-pressed={available}
              onClick={() => setAvailability(true)}
            >
              Disponible
            </button>
            <button
              type="button"
              className={!available ? 'active sold-out' : ''}
              aria-pressed={!available}
              onClick={() => setAvailability(false)}
            >
              Agotado
            </button>
          </fieldset>
          <p className="admin-field-help">
            Marcar como agotado pone todas las existencias en cero. Un precio
            vacío desactiva la compra de esa presentación. Todos los importes
            son USD.
          </p>
          <fieldset className="admin-variant-table">
            <legend className="sr-only">Precios por presentación</legend>
            <div className="admin-variant-head" aria-hidden="true">
              <span />
              {productPresentationOrder.map((presentation) => (
                <strong key={presentation}>
                  {productPresentationLabels[presentation]}
                </strong>
              ))}
            </div>
            <div className="admin-variant-row">
              <b>Precio</b>
              {productPresentationOrder.map((presentation) => (
                <label
                  key={presentation}
                  data-presentation={productPresentationLabels[presentation]}
                >
                  <span className="sr-only">
                    Precio {productPresentationLabels[presentation]}
                  </span>
                  <i aria-hidden="true">$</i>
                  <AdminMoneyInput
                    cents={product.prices[presentation]}
                    label={`Precio ${productPresentationLabels[presentation]} en USD`}
                    onChange={(value) =>
                      onPatch({
                        prices: { ...product.prices, [presentation]: value },
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <div className="admin-variant-row">
              <b>Existencias</b>
              {productPresentationOrder.map((presentation) => (
                <label
                  key={presentation}
                  data-presentation={productPresentationLabels[presentation]}
                >
                  <span className="sr-only">
                    Existencias {productPresentationLabels[presentation]}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={product.stocks[presentation]}
                    onChange={(event) => {
                      const stock = Number(event.target.value);
                      if (Number.isInteger(stock) && stock >= 0) {
                        onPatch({
                          stocks: { ...product.stocks, [presentation]: stock },
                        });
                      }
                    }}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className="admin-editor-section admin-media-editor">
          <div className="admin-section-title">
            <span>C</span>
            <div>
              <p>IMÁGENES</p>
              <h3>Galería y medios</h3>
            </div>
          </div>

          <AdminMediaUpload
            disabled={blocked || product.images.length >= 30}
            onBusyChange={onUploadChange}
            onUploaded={(url) => onPatch({ images: [...product.images, url] })}
          />
          <div className="admin-media-summary">
            <span>
              <Star aria-hidden="true" />
              Principal: foto 1
            </span>
            <span>
              <Smartphone aria-hidden="true" />
              Móvil:{' '}
              {product.mobileImage
                ? photoLabel(product.mobileImage)
                : 'Usa la principal'}
            </span>
            <span>
              <Film aria-hidden="true" />
              Video: {product.video ? 'Original conservado' : 'Sin asignar'}
            </span>
          </div>

          <div className="admin-selected-media">
            {product.images.map((url, index) => (
              <article key={url}>
                <div>
                  <Image src={url} alt="" fill sizes="190px" />
                  {index === 0 ? (
                    <b>Principal</b>
                  ) : (
                    <span>Foto {index + 1}</span>
                  )}
                </div>
                <p>
                  Foto {index + 1}
                  {product.cardImage === url ? ' · portada' : ''}
                </p>
                <nav aria-label={`Acciones para imagen ${index + 1}`}>
                  <button
                    type="button"
                    disabled={index === 0}
                    title="Usar como imagen principal"
                    aria-label="Usar como imagen principal"
                    onClick={() =>
                      onPatch({
                        images: [
                          url,
                          ...product.images.filter((item) => item !== url),
                        ],
                      })
                    }
                  >
                    <Star aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === 0}
                    title="Mover a la izquierda"
                    aria-label="Mover a la izquierda"
                    onClick={() => moveImage(index, -1)}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === product.images.length - 1}
                    title="Mover a la derecha"
                    aria-label="Mover a la derecha"
                    onClick={() => moveImage(index, 1)}
                  >
                    <ChevronRight aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={product.images.length <= 1}
                    title="Quitar imagen"
                    aria-label="Quitar imagen"
                    onClick={() => removeImage(url)}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </nav>
              </article>
            ))}
          </div>

          <details className="admin-media-picker">
            <summary>
              <ImagePlus aria-hidden="true" /> Elegir de la biblioteca
            </summary>
            <div>
              {images.map((item) => (
                <button
                  type="button"
                  key={item.url}
                  disabled={
                    selected.has(item.url) || product.images.length >= 30
                  }
                  onClick={() =>
                    onPatch({ images: [...product.images, item.url] })
                  }
                >
                  <span>
                    <Image src={item.url} alt="" fill sizes="130px" />
                  </span>
                  <b>{selected.has(item.url) ? 'AÑADIDA' : 'AÑADIR'}</b>
                </button>
              ))}
            </div>
          </details>

          <div className="admin-media-selects">
            <label>
              <span>Portada de tarjeta</span>
              <select
                value={product.cardImage || product.images[0]}
                onChange={(event) => onPatch({ cardImage: event.target.value })}
              >
                {photoOptions.map((url) => (
                  <option key={url} value={url}>
                    {photoLabel(url)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Imagen móvil</span>
              <select
                value={product.mobileImage || ''}
                onChange={(event) =>
                  onPatch({ mobileImage: event.target.value || undefined })
                }
              >
                <option value="">Usar imagen principal</option>
                {product.images.map((url) => (
                  <option key={url} value={url}>
                    {photoLabel(url)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Miniatura del video</span>
              <select
                value={product.videoPoster || product.images[0]}
                onChange={(event) =>
                  onPatch({ videoPoster: event.target.value })
                }
              >
                {photoOptions.map((url) => (
                  <option key={url} value={url}>
                    {photoLabel(url)}
                  </option>
                ))}
              </select>
            </label>
            {product.video ? (
              <details className="admin-video-check">
                <summary>
                  <Film size={16} /> Comprobar video original
                </summary>
                <p>El video se conserva al guardar cambios de este producto.</p>
                <video
                  src={product.video}
                  poster={product.videoPoster || product.images[0]}
                  controls
                  muted
                  playsInline
                  preload="none"
                />
              </details>
            ) : null}
          </div>
        </section>
      </fieldset>
      <footer className="admin-editor-actions">
        <div aria-live="polite">
          {failed ? (
            <div>
              <p role="alert" className="admin-form-error">
                {notice}
              </p>
              <button
                className="admin-text-button"
                type="button"
                disabled={blocked}
                onClick={onReload}
              >
                Cargar versión guardada
              </button>
            </div>
          ) : (
            <output className={dirty ? '' : 'admin-form-success'}>
              {dirty ? 'Tienes cambios sin guardar.' : notice}
            </output>
          )}
          <small>
            Al guardar se actualizan la tienda y los precios del carrito en
            todos los dispositivos.
          </small>
        </div>
        <div>
          <button
            className="admin-edit"
            type="button"
            onClick={onCancel}
            disabled={blocked}
          >
            {dirty ? 'Descartar y volver' : 'Volver a productos'}
          </button>
          <button
            className="admin-save"
            type="submit"
            disabled={blocked || !dirty}
          >
            {uploading
              ? 'Subiendo foto…'
              : saving
                ? 'Guardando…'
                : 'Guardar cambios'}
          </button>
        </div>
      </footer>
    </form>
  );
}
