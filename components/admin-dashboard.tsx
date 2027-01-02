'use client';

import Image from 'next/image';
import Link from '@/components/static-link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPromotionEditor } from '@/components/admin-promotion-editor';
import {
  AdminInteractions,
  discardChanges,
  useAdminInteractions,
} from '@/components/admin-interactions';
import {
  Package,
  ShoppingBag,
  Tags,
  Layers,
  Mail,
  ChartNoAxesCombined,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { AdminProductEditor } from '@/components/admin-product-editor';
import { AdminAccess } from '@/components/admin-access';
import { AdminStorefrontAccess } from '@/components/admin-storefront-access';
import { AdminOrdersPanel } from '@/components/admin-orders-panel';
import { assets } from '@/data/assets';
import {
  fetchCommerceCatalog,
  currentCommerceCatalog,
} from '@/lib/commerce-store';
import { useCatalogStore } from '@/components/catalog-context';
import {
  orderPresentationOrder,
  orderPresentationLabels,
  type Product,
} from '@/data/products';
import { waxPresentationOrder } from '@/data/wax';
import { getCatalogPresentationLabel } from '@/data/catalog-cart';
import { useWaxProduct } from '@/hooks/use-wax-product';
import { usePromotionStore } from '@/components/promotion-provider';
import { mediaLibrary } from '@/lib/media-library';
import {
  LOCAL_ADMIN_EVENT,
  LOCAL_ANALYTICS_KEY,
  LOCAL_MESSAGES_KEY,
  readLocalAnalytics,
  readLocalMessages,
  updateLocalMessageStatus,
  type LocalAnalyticsEntry,
  type LocalMessage,
} from '@/lib/local-admin-store';

type Tab =
  | 'orders'
  | 'products'
  | 'promotion'
  | 'access'
  | 'wax'
  | 'messages'
  | 'metrics';
type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';
const tabs = [
  {
    id: 'orders',
    label: 'Pedidos',
    description: 'Consulta pagos, datos de entrega y el avance de cada envío.',
    icon: Package,
  },
  {
    id: 'products',
    label: 'Productos',
    description:
      'Gestiona precios en USD, existencias, fotos y textos de Exclusive Drop.',
    icon: ShoppingBag,
  },
  {
    id: 'promotion',
    label: 'Promociones',
    description: 'Edita los paquetes y revisa cómo se publican en la tienda.',
    icon: Tags,
  },
  {
    id: 'access',
    label: 'Código de acceso',
    description: 'Controla quién puede abrir la tienda.',
    icon: ShieldCheck,
  },
  {
    id: 'wax',
    label: 'Wax · consulta',
    description: 'Consulta las presentaciones de Wax. Su venta sigue pausada.',
    icon: Layers,
  },
  {
    id: 'messages',
    label: 'Mensajes locales',
    description:
      'Solo formularios enviados desde este navegador. No es una bandeja global.',
    icon: Mail,
  },
  {
    id: 'metrics',
    label: 'Actividad local',
    description: 'Actividad registrada con consentimiento en este navegador.',
    icon: ChartNoAxesCombined,
  },
] as const;
const cloneProduct = (product: Product): Product =>
  JSON.parse(JSON.stringify(product)) as Product;

function summarize(entries: LocalAnalyticsEntry[], key: 'event' | 'path') {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const value = entry[key];
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

export function AdminDashboard() {
  return (
    <AdminInteractions>
      <AdminAccess>
        <ProtectedAdminDashboard />
      </AdminAccess>
    </AdminInteractions>
  );
}

function ProtectedAdminDashboard() {
  const { products, saveProduct } = useCatalogStore();
  const guard = useAdminInteractions();
  const [catalogState, setCatalogState] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const [productFilter, setProductFilter] = useState('all');
  const [orderBusy, setOrderBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [promotionPending, setPromotionPending] = useState({
    dirty: false,
    busy: false,
  });
  const waxProduct = useWaxProduct();
  const { promotions, savePromotion } = usePromotionStore();
  const [tab, setTab] = useState<Tab>('orders');
  const [query, setQuery] = useState('');
  const [accessBusy, setAccessBusy] = useState(false);
  const [orderDirty, setOrderDirty] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [notice, setNotice] = useState('Sin cambios pendientes.');
  const [editingVersion, setEditingVersion] = useState(0);
  const [editorEpoch, setEditorEpoch] = useState(0);
  const onPromotionPending = useCallback(
    (dirty: boolean, busy: boolean) => setPromotionPending({ dirty, busy }),
    [],
  );
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [analytics, setAnalytics] = useState<LocalAnalyticsEntry[]>([]);
  const pending =
    orderDirty ||
    promotionPending.dirty ||
    saveState === 'dirty' ||
    saveState === 'error';
  const saving =
    accessBusy ||
    uploading ||
    orderBusy ||
    promotionPending.busy ||
    saveState === 'saving';
  useEffect(() => {
    guard.updatePending({ dirty: pending, busy: saving });
  }, [guard, pending, saving]);
  useEffect(() => {
    void fetchCommerceCatalog()
      .then(() => setCatalogState('ready'))
      .catch(() => setCatalogState('error'));
  }, []);
  async function changeTab(next: Tab) {
    if (next === tab || saving) return;
    if (pending && !(await guard.confirm(discardChanges))) return;
    setOrderDirty(false);
    setPromotionPending({ dirty: false, busy: false });
    setSaveState('idle');
    setEditing(null);
    setNotice('Sin cambios pendientes.');
    setTab(next);
    setQuery('');
  }
  useEffect(() => {
    const refresh = () => {
      setMessages(readLocalMessages());
      setAnalytics(readLocalAnalytics());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === LOCAL_MESSAGES_KEY || event.key === LOCAL_ANALYTICS_KEY)
        refresh();
    };
    refresh();
    window.addEventListener(LOCAL_ADMIN_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LOCAL_ADMIN_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (pending) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);

  const filteredProducts = products.filter(
    (product) =>
      (productFilter === 'all' ||
        (productFilter === 'hidden'
          ? product.hidden
          : !product.hidden &&
            (productFilter === 'available'
              ? product.available
              : !product.available))) &&
      [product.name, product.slug]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const filteredMessages = messages.filter((message) =>
    [message.name, message.email, message.subject, message.message]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const events = useMemo(() => summarize(analytics, 'event'), [analytics]);
  const paths = useMemo(() => summarize(analytics, 'path'), [analytics]);
  const productViews = useMemo(() => {
    const counts = new Map<string, number>();
    analytics
      .filter((entry) => entry.event === 'view_product')
      .forEach((entry) => {
        const slug = entry.properties.slug || 'unknown';
        counts.set(slug, (counts.get(slug) || 0) + 1);
      });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [analytics]);

  async function openEditor(product: Product, confirmed = false) {
    if (saving) return;
    if (
      !confirmed &&
      (saveState === 'dirty' || saveState === 'error') &&
      !(await guard.confirm(discardChanges))
    )
      return;
    setEditingVersion(
      currentCommerceCatalog().versions?.['product:' + product.slug] || 0,
    );
    setEditorEpoch((v) => v + 1);
    setEditing(cloneProduct(product));
    setSaveState('idle');
    setNotice('Sin cambios pendientes.');
    window.scrollTo({ top: 0 });
  }

  async function saveDraft() {
    if (!editing || saving || !pending) return;
    const invalidStock = Object.values(editing.stocks).some(
      (stock) => !Number.isInteger(stock) || stock < 0,
    );
    const invalidPrice = Object.values(editing.prices).some(
      (price) => price !== null && (!Number.isInteger(price) || price < 0),
    );
    if (
      !editing.name.trim() ||
      !editing.description.es.trim() ||
      !editing.description.en.trim() ||
      !editing.images.length ||
      invalidStock ||
      invalidPrice
    ) {
      setSaveState('error');
      setNotice('Revisa nombre, descripciones, imágenes, precios y stock.');
      return;
    }
    setSaveState('saving');
    setNotice('Guardando en el backend…');
    await new Promise<void>((resolve) =>
      window.requestAnimationFrame(() => resolve()),
    );
    try {
      const next: Product = {
        ...editing,
        name: editing.name.trim(),
        description: {
          es: editing.description.es.trim(),
          en: editing.description.en.trim(),
        },
        available: Object.values(editing.stocks).some((stock) => stock > 0),
        updatedAt: new Date().toISOString(),
      };
      await saveProduct(next, editingVersion);
      setEditingVersion(
        currentCommerceCatalog().versions?.['product:' + next.slug] || 0,
      );
      setEditing(cloneProduct(next));
      setSaveState('saved');
      setNotice('Producto guardado. Los cambios ya se aplican en la tienda.');
    } catch {
      setSaveState('error');
      setNotice(
        'No se pudo guardar. Revisa la conexión o vuelve a abrir el producto si cambió en otra sesión.',
      );
    }
  }

  function setMessageStatus(id: string, status: LocalMessage['status']) {
    try {
      updateLocalMessageStatus(id, status);
      setNotice('Estado del mensaje actualizado localmente.');
    } catch {
      setNotice('No se pudo actualizar el mensaje.');
    }
  }

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <Image
            src={assets.extras.logo}
            alt="CUATESFARMZ"
            width={72}
            height={72}
          />
          <span>
            <b>CUATESFARMZ</b>
            <small>Panel de administración</small>
          </span>
        </div>
        <nav aria-label="Secciones del administrador">
          <p className="admin-nav-caption">Tienda</p>
          {tabs.slice(0, 4).map((item) => (
            <button
              type="button"
              key={item.id}
              aria-current={tab === item.id ? 'page' : undefined}
              className={tab === item.id ? 'active' : ''}
              disabled={saving}
              onClick={() => void changeTab(item.id)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
          <details className="admin-extra-tools">
            <summary>Otras herramientas</summary>
            {tabs.slice(4).map((item) => (
              <button
                type="button"
                key={item.id}
                aria-current={tab === item.id ? 'page' : undefined}
                className={tab === item.id ? 'active' : ''}
                disabled={saving}
                onClick={() => void changeTab(item.id)}
              >
                <item.icon size={18} />
                <span>{item.label}</span>
              </button>
            ))}
          </details>
        </nav>
        <Link
          className="admin-store-link"
          prefetch={false}
          href="/"
          target="_blank"
        >
          <ExternalLink size={16} />
          Abrir tienda
        </Link>
        <p className="admin-private-note">
          <ShieldCheck size={14} /> Acceso privado
        </p>
      </aside>

      <section className="admin-main">
        <header>
          <div>
            <p>CUATESFARMZ / ADMIN PRIVADO</p>
            <h1>{tabs.find((item) => item.id === tab)?.label}</h1>
            <p className="admin-page-description">
              {tabs.find((item) => item.id === tab)?.description}
            </p>
          </div>
          <div className="admin-notice">
            <output
              className={
                saveState === 'dirty' || saveState === 'error' ? 'dirty' : ''
              }
              aria-live="polite"
            >
              {uploading
                ? 'Subiendo foto…'
                : saving
                  ? 'Procesando…'
                  : pending
                    ? 'Cambios sin guardar'
                    : notice}
            </output>
            {tab === 'products' || tab === 'messages' ? (
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar…"
                disabled={Boolean(editing)}
                aria-label="Buscar en esta sección"
              />
            ) : null}
          </div>
        </header>

        {tab === 'orders' ? (
          <AdminOrdersPanel
            onDirtyChange={setOrderDirty}
            onBusyChange={setOrderBusy}
          />
        ) : null}
        {tab === 'access' ? (
          <AdminStorefrontAccess onBusyChange={setAccessBusy} />
        ) : null}
        {tab === 'messages' || tab === 'metrics' ? (
          <aside className="admin-local-banner">
            <strong>Solo este navegador</strong>
            <p>
              Estos datos no incluyen la actividad de otros dispositivos ni las
              órdenes del backend.
            </p>
          </aside>
        ) : null}
        {(tab === 'products' || tab === 'promotion') &&
        catalogState !== 'ready' ? (
          <div className="admin-data-state">
            {catalogState === 'loading' ? (
              <output>Cargando catálogo guardado…</output>
            ) : (
              <>
                <h2>No se pudo cargar el catálogo</h2>
                <p>
                  Comprueba la conexión antes de editar. Los cambios guardados
                  están a salvo.
                </p>
                <button
                  className="admin-secondary-button"
                  onClick={() => {
                    setCatalogState('loading');
                    void fetchCommerceCatalog()
                      .then(() => setCatalogState('ready'))
                      .catch(() => setCatalogState('error'));
                  }}
                >
                  Reintentar
                </button>
              </>
            )}
          </div>
        ) : null}
        {tab === 'products' && catalogState === 'ready' ? (
          <section
            className="admin-products-view"
            data-editing={Boolean(editing)}
          >
            {!editing ? (
              <div className="admin-catalog-toolbar">
                <span>
                  {filteredProducts.length} de {products.length} productos
                </span>
                <label>
                  Mostrar
                  <select
                    value={productFilter}
                    onChange={(e) => setProductFilter(e.target.value)}
                  >
                    <option value="all">Todos</option>
                    <option value="available">Disponibles</option>
                    <option value="sold-out">Agotados</option>
                    <option value="hidden">Ocultos</option>
                  </select>
                </label>
              </div>
            ) : null}
            <div className="admin-product-list">
              {filteredProducts.map((product) => {
                const status = product.hidden
                  ? 'Oculto'
                  : product.available
                    ? 'Disponible'
                    : 'Agotado';
                return (
                  <article key={product.slug}>
                    <div className="admin-product-row">
                      <div className="admin-product-id">
                        <Image
                          src={product.images[0]}
                          alt=""
                          width={84}
                          height={84}
                        />
                        <div>
                          <b>{product.name}</b>
                          <span>{product.slug}</span>
                        </div>
                      </div>
                      <strong className="admin-status-pill" data-state={status}>
                        {status}
                      </strong>
                      <div className="admin-row-variants">
                        {orderPresentationOrder.map((presentation) => (
                          <span key={presentation}>
                            <b>{orderPresentationLabels[presentation]}</b>{' '}
                            {product.orderPrices?.[presentation] == null
                              ? '—'
                              : `$${(product.orderPrices[presentation] / 100).toFixed(2)}`}
                          </span>
                        ))}
                      </div>
                      <button
                        className="admin-edit"
                        type="button"
                        aria-label={`Editar ${product.name}`}
                        onClick={() => void openEditor(product)}
                      >
                        Editar
                      </button>
                    </div>
                  </article>
                );
              })}
              {!filteredProducts.length ? (
                <div className="admin-data-state">
                  <h2>No se encontraron productos</h2>
                  <p>Prueba con otro nombre o cambia el filtro.</p>
                </div>
              ) : null}
            </div>
            {editing ? (
              <AdminProductEditor
                key={editing.slug + ':' + editingVersion + ':' + editorEpoch}
                product={editing}
                media={mediaLibrary}
                saving={saveState === 'saving'}
                dirty={pending}
                notice={notice}
                failed={saveState === 'error'}
                uploading={uploading}
                onUploadChange={setUploading}
                onReload={async () => {
                  if (pending && !(await guard.confirm(discardChanges))) return;
                  setSaveState('saving');
                  setNotice('Cargando la versión guardada…');
                  try {
                    await fetchCommerceCatalog();
                    const next = currentCommerceCatalog().products.find(
                      (p) => p.slug === editing.slug,
                    );
                    if (next) await openEditor(next, true);
                  } catch {
                    setSaveState('error');
                    setNotice(
                      'No se pudo recargar. Comprueba la conexión e inténtalo otra vez.',
                    );
                  }
                }}
                onPatch={(patch) => {
                  setEditing((current) =>
                    current ? { ...current, ...patch } : current,
                  );
                  setSaveState('dirty');
                  setNotice('Cambios sin guardar.');
                }}
                onSave={saveDraft}
                onCancel={async () => {
                  if (pending && !(await guard.confirm(discardChanges))) return;
                  setEditing(null);
                  setSaveState('idle');
                  setNotice('Edición cancelada.');
                }}
              />
            ) : null}
          </section>
        ) : null}

        {tab === 'promotion' && catalogState === 'ready' ? (
          <AdminPromotionEditor
            promotions={promotions}
            products={products}
            onSave={savePromotion}
            versionFor={(slug) =>
              currentCommerceCatalog().versions?.['promotion:' + slug] || 0
            }
            onPending={onPromotionPending}
          />
        ) : null}

        {tab === 'wax' ? (
          <section className="admin-wax-view">
            <div className="admin-wax-card">
              <header>
                <div>
                  <p className="section-kicker">PRODUCTO / WAX</p>
                  <h2>Venta pausada</h2>
                </div>
                <strong className="admin-stock-status coming-soon">
                  Próximamente
                </strong>
              </header>
              <p>
                Wax no está a la venta. Esta sección es de consulta y no
                modifica su disponibilidad ni sus precios.
              </p>
              <div className="admin-wax-packages">
                {waxPresentationOrder.map((presentation) => (
                  <article key={presentation}>
                    <span>
                      {getCatalogPresentationLabel(presentation, 'es')}
                    </span>
                    <strong>
                      ${(waxProduct.prices[presentation] / 100).toFixed(0)}
                    </strong>
                    <small>
                      $
                      {(waxProduct.perPiecePrices[presentation] / 100).toFixed(
                        0,
                      )}{' '}
                      por pieza
                    </small>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {tab === 'messages' ? (
          <section className="admin-messages">
            {filteredMessages.length ? (
              filteredMessages.map((message) => (
                <article key={message.id}>
                  <header>
                    <div>
                      <span>
                        {message.status === 'NEW'
                          ? 'Nuevo'
                          : message.status === 'READ'
                            ? 'Leído'
                            : 'Archivado'}
                      </span>
                      <time dateTime={message.createdAt}>
                        {new Intl.DateTimeFormat('es-MX', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(message.createdAt))}
                      </time>
                    </div>
                    <h2>{message.subject}</h2>
                    <p>
                      {message.name} · {message.email}
                    </p>
                  </header>
                  <p>{message.message}</p>
                  <div>
                    <button
                      onClick={() => setMessageStatus(message.id, 'READ')}
                      disabled={message.status === 'READ'}
                    >
                      Marcar leído
                    </button>
                    <button
                      onClick={() => setMessageStatus(message.id, 'ARCHIVED')}
                      disabled={message.status === 'ARCHIVED'}
                    >
                      Archivar
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="admin-empty">
                <b>NO HAY MENSAJES LOCALES</b>
                <p>
                  Los formularios enviados en este navegador aparecerán aquí.
                </p>
              </div>
            )}
          </section>
        ) : null}

        {tab === 'metrics' ? (
          <section className="admin-analytics">
            <div className="admin-metric-cards">
              <article>
                <span>Visitas</span>
                <strong>
                  {events.find((item) => item.label === 'page_view')?.count ||
                    0}
                </strong>
              </article>
              <article>
                <span>Productos vistos</span>
                <strong>
                  {events.find((item) => item.label === 'view_product')
                    ?.count || 0}
                </strong>
              </article>
              <article>
                <span>Videos reproducidos</span>
                <strong>
                  {events.find((item) => item.label === 'video_play')?.count ||
                    0}
                </strong>
              </article>
              <article>
                <span>Carrito</span>
                <strong>
                  {events.find((item) => item.label === 'add_to_cart')?.count ||
                    0}
                </strong>
              </article>
            </div>
            <div className="admin-metric-lists">
              <div>
                <p className="section-kicker">PRODUCTOS</p>
                <h2>Más vistos</h2>
                {productViews.length ? (
                  productViews.slice(0, 5).map(([slug, count]) => (
                    <article key={slug}>
                      <span>
                        {products.find((product) => product.slug === slug)
                          ?.name || slug}
                      </span>
                      <strong>{count}</strong>
                    </article>
                  ))
                ) : (
                  <p>Sin visualizaciones locales todavía.</p>
                )}
              </div>
              <div>
                <p className="section-kicker">PÁGINAS</p>
                <h2>Principales</h2>
                {paths.length ? (
                  paths.slice(0, 6).map((item) => (
                    <article key={item.label}>
                      <span>{item.label}</span>
                      <strong>{item.count}</strong>
                    </article>
                  ))
                ) : (
                  <p>Sin visitas locales todavía.</p>
                )}
              </div>
            </div>
          </section>
        ) : null}
      </section>
    </main>
  );
}
