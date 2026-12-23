'use client';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SubmitEvent,
} from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Package,
  Printer,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';
import {
  discardChanges,
  useAdminInteractions,
} from '@/components/admin-interactions';
import { getBundlePresentationLabel } from '@/data/promotion';
import { adminFetch, useAdminIdentity } from '@/components/admin-access';
import {
  adminMoney,
  effectiveDelivery,
  fulfillmentLabels,
  fulfillmentStatuses,
  paymentLabels,
  type FulfillmentStatus,
  type OrderDetail,
  type OrderList,
} from '@/lib/admin-orders';
import {
  adminDeliverySchema as deliverySchema,
  emptyDelivery,
  type AdminDelivery as CheckoutDelivery,
} from '@/lib/checkout-delivery';
const time = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : '—';
const messages: Record<string, string> = {
  version_conflict:
    'Este pedido cambió en otra sesión. Vuelve a cargarlo antes de guardar.',
  payment_required: 'Solo puedes preparar y enviar pedidos pagados.',
  tracking_required:
    'Para marcarlo como enviado o entregado, indica transportista y número de seguimiento.',
  invalid_update: 'Revisa los datos del formulario.',
  admin_unavailable: 'No se pudo conectar con el servidor. Inténtalo otra vez.',
};
function csvCell(value: string | number | null | undefined) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function AdminOrdersPanel({
  onDirtyChange,
  onBusyChange,
}: {
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { csrf } = useAdminIdentity();
  const { confirm } = useAdminInteractions();
  const [detailReload, setDetailReload] = useState(0);
  const [listError, setListError] = useState('');
  const [mode, setMode] = useState('live'),
    [payment, setPayment] = useState('all'),
    [status, setStatus] = useState('all'),
    [search, setSearch] = useState(''),
    [query, setQuery] = useState(''),
    [page, setPage] = useState(1);
  const [list, setList] = useState<OrderList | null>(null),
    [selected, setSelected] = useState<string | null>(null),
    [order, setOrder] = useState<OrderDetail | null>(null),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [detailLoading, setDetailLoading] = useState(false),
    [notice, setNotice] = useState(''),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  const [draft, setDraft] = useState({
    status: 'unfulfilled' as FulfillmentStatus,
    carrier: '',
    trackingNumber: '',
    trackingUrl: '',
    notes: '',
  });
  const [editDelivery, setEditDelivery] = useState(false),
    [delivery, setDelivery] = useState<CheckoutDelivery>(emptyDelivery);
  const dirty = useRef(false);
  const [hasChanges, setHasChanges] = useState(false);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  const applyDetail = useCallback(
    (value: OrderDetail) => {
      setOrder(value);
      setDraft({
        status: value.fulfillment_status,
        carrier: value.carrier,
        trackingNumber: value.tracking_number,
        trackingUrl: value.tracking_url,
        notes: value.notes,
      });
      const address = effectiveDelivery(value);
      setEditDelivery(false);
      setDelivery(
        address
          ? {
              name: address.name,
              email: address.email,
              phone: address.phone,
              country: address.address.country === 'US' ? 'US' : 'MX',
              line1: address.address.line1,
              line2: address.address.line2 || '',
              city: address.address.city || '',
              state: address.address.state || '',
              postalCode: address.address.postal_code || '',
            }
          : emptyDelivery,
      );
      dirty.current = false;
      setHasChanges(false);
      onDirtyChange(false);
    },
    [onDirtyChange],
  );
  const loadDetail = useCallback(
    async (id: string, signal?: AbortSignal) => {
      const r = await adminFetch('/.netlify/functions/admin-orders?id=' + id, {
        signal,
      });
      if (!r.ok) throw new Error('admin_unavailable');
      const value = (await r.json()) as OrderDetail;
      if (!signal?.aborted) applyDetail(value);
    },
    [applyDetail],
  );
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      setLoading(true);
      setList(null);
      setListError('');
    });
    const params = new URLSearchParams({
      mode,
      payment,
      status,
      q: query,
      page: String(page),
    });
    void adminFetch('/.netlify/functions/admin-orders?' + params, {
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const value = (await r.json()) as OrderList;
        if (!controller.signal.aborted) {
          setList(value);
          setListError('');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setListError(
            'No se pudieron cargar los pedidos. Comprueba la conexión y pulsa Actualizar.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [mode, payment, status, query, page, reload]);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    queueMicrotask(() => {
      setDetailLoading(true);
      setError('');
      setOrder(null);
    });
    void Promise.resolve()
      .then(() => loadDetail(selected, controller.signal))
      .catch(() => {
        if (!controller.signal.aborted)
          setError('No se pudo cargar el detalle del pedido.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [selected, loadDetail, detailReload]);
  async function choose(id: string | null) {
    if (busy) return false;
    if (id === selected) return true;
    if (dirty.current && !(await confirm(discardChanges))) return false;
    dirty.current = false;
    setHasChanges(false);
    onDirtyChange(false);
    setSelected(id);
    setOrder(null);
    setDetailLoading(Boolean(id));
    setNotice('');
    setError('');
    return true;
  }
  async function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!order || busy || !hasChanges) return;
    if (editDelivery && !deliverySchema.safeParse(delivery).success) {
      setError('Completa una dirección y datos de contacto válidos.');
      return;
    }
    if (
      draft.status === 'cancelled' &&
      order.fulfillment_status !== 'cancelled' &&
      !(await confirm({
        title: '¿Cancelar la preparación?',
        description:
          'El pedido quedará cancelado para envío. El pago no se reembolsa; los reembolsos se gestionan en Stripe.',
        action: 'Cancelar preparación',
        destructive: true,
      }))
    )
      return;
    setBusy(true);
    onBusyChange(true);
    setError('');
    setNotice('');
    try {
      const r = await adminFetch(
        '/.netlify/functions/admin-orders?id=' + order.id,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify({
            ...draft,
            expectedVersion: order.version,
            delivery: editDelivery
              ? deliverySchema.parse(delivery)
              : order.delivery_override
                ? delivery
                : null,
          }),
        },
      );
      const result = (await r.json()) as OrderDetail & { error?: string };
      if (!r.ok)
        throw new Error(
          messages[result.error || ''] || 'No se pudo guardar el pedido.',
        );
      applyDetail(result as OrderDetail);
      setReload((v) => v + 1);
      setNotice('Pedido actualizado y guardado en el backend.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }
  function exportPage() {
    if (!list) return;
    const rows = [
      [
        'Orden',
        'Fecha',
        'Cliente',
        'Correo',
        'Ciudad',
        'País',
        'Pago',
        'Preparación',
        'Total USD',
        'Transportista',
        'Seguimiento',
      ],
      ...list.orders.map((o) => [
        o.id,
        o.created_at,
        o.shipping_name || o.customer_name,
        o.customer_email,
        o.city,
        o.country,
        paymentLabels[o.status],
        fulfillmentLabels[o.fulfillment_status],
        (o.total_cents / 100).toFixed(2),
        o.carrier,
        o.tracking_number,
      ]),
    ];
    const blob = new Blob(
      ['\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n')],
      { type: 'text/csv;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.href = url;
    link.download = `pedidos-${mode}-pagina-${page}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const recipient = order ? effectiveDelivery(order) : null;
  return (
    <section className="admin-orders-panel">
      <div className="admin-orders-toolbar">
        <div>
          <label htmlFor="orders-mode">Entorno</label>
          <select
            id="orders-mode"
            value={mode}
            disabled={busy}
            onChange={async (e) => {
              const nextMode = e.target.value;
              if (!(await choose(null))) return;
              setMode(nextMode);
              setPage(1);
            }}
          >
            <option value="test">Pruebas · sin cargos reales</option>
            <option value="live">Producción · pagos reales</option>
          </select>
        </div>
        <button
          type="button"
          onClick={async () => {
            if (dirty.current && !(await confirm(discardChanges))) return;
            dirty.current = false;
            setHasChanges(false);
            onDirtyChange(false);
            setReload((v) => v + 1);
            if (selected) setDetailReload((v) => v + 1);
          }}
          disabled={loading || busy}
        >
          <RefreshCw size={16} />
          Actualizar
        </button>
        <button
          type="button"
          onClick={exportPage}
          disabled={!list?.orders.length}
        >
          <Download size={16} />
          Exportar página
        </button>
      </div>
      <div className="admin-order-stats">
        {[
          ['Pagados', list?.stats.paid],
          ['Por preparar / en preparación', list?.stats.awaiting],
          ['Enviados', list?.stats.shipped],
          ['Total pagado (USD)', list ? adminMoney(list.stats.collected) : '—'],
        ].map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value ?? '—'}</strong>
          </article>
        ))}
      </div>
      {mode === 'test' ? (
        <p className="admin-orders-mode-note">
          Entorno de pruebas: estas órdenes sirven para comprobar el flujo; no
          deben enviarse.
        </p>
      ) : null}
      {listError ? (
        <p role="alert" className="admin-orders-error">
          {listError}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="admin-orders-error">
          {error}
        </p>
      ) : null}
      {notice ? (
        <output className="admin-orders-success">{notice}</output>
      ) : null}
      <div className={`admin-orders-layout ${selected ? 'has-selection' : ''}`}>
        <div className="admin-orders-list">
          <form
            className="admin-order-filters"
            onSubmit={(e) => {
              e.preventDefault();
              setQuery(search);
              setPage(1);
            }}
          >
            <label>
              <span>Buscar pedido o cliente</span>
              <div>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nombre, correo, producto o folio"
                />
                <button type="submit" aria-label="Buscar pedidos">
                  <Search size={18} />
                </button>
              </div>
            </label>
            <div>
              <label>
                Pago
                <select
                  value={payment}
                  onChange={(e) => {
                    setPayment(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">Todos</option>
                  <option value="paid">Pagado</option>
                  <option value="pending">Pendiente</option>
                  <option value="expired">Vencido</option>
                </select>
              </label>
              <label>
                Preparación
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">Todos</option>
                  {fulfillmentStatuses.map((s) => (
                    <option key={s} value={s}>
                      {fulfillmentLabels[s]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </form>
          <output className="admin-orders-count">
            {loading ? 'Cargando…' : `${list?.total || 0} pedidos`}
          </output>
          {list?.orders.map((o) => (
            <button
              type="button"
              className={`admin-order-row ${o.id === selected ? 'selected' : ''}`}
              key={o.id}
              disabled={busy}
              aria-current={o.id === selected ? true : undefined}
              onClick={() => void choose(o.id)}
            >
              <span>
                <b>#{o.id.slice(0, 8).toUpperCase()}</b>
                <time>{time(o.created_at)}</time>
              </span>
              <strong>
                {o.shipping_name ||
                  o.customer_name ||
                  'Sin datos de entrega todavía'}
              </strong>
              <span>
                {o.city || '—'}
                {o.country ? ' · ' + o.country : ''}
                <b>{adminMoney(o.total_cents)}</b>
              </span>
              <span className="admin-order-badges">
                <i data-status={o.status}>
                  {paymentLabels[o.status] || o.status}
                </i>
                <i data-status={o.fulfillment_status}>
                  {fulfillmentLabels[o.fulfillment_status]}
                </i>
              </span>
            </button>
          ))}
          {loading ? (
            <div className="admin-data-state">
              <output>Cargando pedidos…</output>
            </div>
          ) : null}
          {!loading && !listError && !list?.orders.length ? (
            <div className="admin-order-empty">
              <Package size={28} />
              <h2>No hay pedidos con estos filtros.</h2>
              <p>
                Los nuevos pedidos aparecerán aquí cuando se inicie el checkout.
              </p>
            </div>
          ) : null}
          <div className="admin-orders-pagination">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((v) => v - 1)}
              aria-label="Página anterior"
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              Página {page} de {Math.max(1, Math.ceil((list?.total || 0) / 25))}
            </span>
            <button
              type="button"
              disabled={loading || page * 25 >= (list?.total || 0)}
              onClick={() => setPage((v) => v + 1)}
              aria-label="Página siguiente"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div className="admin-order-detail">
          {detailLoading ? (
            <div className="admin-data-state">
              <output>Cargando detalle…</output>
              <button
                type="button"
                className="admin-secondary-button"
                onClick={() => void choose(null)}
              >
                Volver a pedidos
              </button>
            </div>
          ) : order && selected ? (
            <>
              <div className="admin-order-detail-top">
                <button
                  className="admin-order-back"
                  type="button"
                  disabled={busy}
                  onClick={() => void choose(null)}
                >
                  <ArrowLeft size={16} />
                  Volver a pedidos
                </button>
                <button
                  type="button"
                  disabled={busy || hasChanges}
                  title={
                    hasChanges
                      ? 'Guarda o descarta los cambios antes de imprimir'
                      : undefined
                  }
                  onClick={() => window.print()}
                >
                  <Printer size={16} />
                  Imprimir preparación
                </button>
              </div>
              <header>
                <p className="section-kicker">
                  ORDEN · {order.mode === 'test' ? 'PRUEBA' : 'PRODUCCIÓN'}
                </p>
                <h2>#{order.id.slice(0, 8).toUpperCase()}</h2>
                <code>{order.id}</code>
                <p>{time(order.created_at)}</p>
                <span className="admin-order-badges">
                  <i data-status={order.status}>
                    {paymentLabels[order.status]}
                  </i>
                  <i data-status={order.fulfillment_status}>
                    {fulfillmentLabels[order.fulfillment_status]}
                  </i>
                </span>
              </header>
              <section className="admin-recipient-card">
                <h3>Destinatario y dirección</h3>
                {recipient ? (
                  <>
                    <strong>{recipient.name}</strong>
                    <address>
                      {recipient.address.line1}
                      <br />
                      {recipient.address.line2 ? (
                        <>
                          {recipient.address.line2}
                          <br />
                        </>
                      ) : null}
                      {recipient.address.postal_code} · {recipient.address.city}
                      <br />
                      {recipient.address.state}, {recipient.address.country}
                    </address>
                    <p>
                      {recipient.email}
                      <br />
                      {recipient.phone}
                    </p>
                  </>
                ) : (
                  <p>
                    Sin dirección guardada. No prepares este pedido hasta
                    completar sus datos.
                  </p>
                )}
                {order.delivery_override ? (
                  <p className="admin-field-help">
                    Se muestran los datos de entrega corregidos. El pedido
                    original se conserva.
                  </p>
                ) : null}
              </section>
              <section className="admin-order-contents">
                <h3>Qué preparar</h3>
                {order.items.map((item, index) => (
                  <article key={index}>
                    <div>
                      <strong>
                        {item.quantity} × {item.product_name}
                      </strong>
                      <small>
                        Presentación:{' '}
                        {item.presentation === 'bundle'
                          ? 'Paquete'
                          : item.presentation === 'halfOz'
                            ? '1/2 Oz'
                            : item.presentation === 'oz'
                              ? 'Oz'
                              : 'QP'}
                      </small>
                      {item.contents.length ? (
                        <ul>
                          {item.contents.map((component) => (
                            <li key={component.slug}>
                              {component.presentation === 'included' ? (
                                component.name
                              ) : (
                                <>
                                  {component.quantity * item.quantity} ×{' '}
                                  {component.name} ·{' '}
                                  {getBundlePresentationLabel(
                                    component.presentation,
                                  )}
                                </>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                    <b>{adminMoney(item.unit_price_cents * item.quantity)}</b>
                  </article>
                ))}
              </section>
              <dl className="admin-order-totals">
                <dt>Subtotal</dt>
                <dd>{adminMoney(order.subtotal_cents)}</dd>
                <dt>Envío</dt>
                <dd>
                  {order.shipping_cents
                    ? adminMoney(order.shipping_cents)
                    : 'Gratis'}
                </dd>
                <dt>Total USD</dt>
                <dd>{adminMoney(order.total_cents)}</dd>
              </dl>
              <form
                className="admin-fulfillment-form"
                onSubmit={save}
                onChange={() => {
                  dirty.current = true;
                  setHasChanges(true);
                  onDirtyChange(true);
                }}
              >
                <fieldset disabled={busy} className="admin-editable-content">
                  <legend className="sr-only">
                    Datos de preparación y envío
                  </legend>
                  <h3>
                    <Truck size={18} />
                    Preparación y envío
                  </h3>
                  <div className="admin-fulfillment-grid">
                    <label>
                      Estado
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            status: e.target.value as FulfillmentStatus,
                          })
                        }
                      >
                        {fulfillmentStatuses.map((s) => (
                          <option
                            value={s}
                            key={s}
                            disabled={
                              order.status !== 'paid' &&
                              ['preparing', 'shipped', 'delivered'].includes(s)
                            }
                          >
                            {fulfillmentLabels[s]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {order.status !== 'paid' ? (
                      <p className="admin-inline-warning">
                        El pago aún no está confirmado. No prepares ni envíes
                        este pedido.
                      </p>
                    ) : null}
                    <label>
                      Transportista
                      <input
                        required={['shipped', 'delivered'].includes(
                          draft.status,
                        )}
                        maxLength={120}
                        value={draft.carrier}
                        onChange={(e) =>
                          setDraft({ ...draft, carrier: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Número de seguimiento
                      <input
                        required={['shipped', 'delivered'].includes(
                          draft.status,
                        )}
                        maxLength={160}
                        value={draft.trackingNumber}
                        onChange={(e) =>
                          setDraft({ ...draft, trackingNumber: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Enlace de seguimiento (opcional)
                      <input
                        type="url"
                        placeholder="https://…"
                        pattern="https://.*"
                        maxLength={2048}
                        value={draft.trackingUrl}
                        onChange={(e) =>
                          setDraft({ ...draft, trackingUrl: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    Notas internas
                    <textarea
                      rows={4}
                      maxLength={4000}
                      value={draft.notes}
                      onChange={(e) =>
                        setDraft({ ...draft, notes: e.target.value })
                      }
                    />
                  </label>
                  <label className="admin-delivery-toggle">
                    <input
                      type="checkbox"
                      checked={editDelivery}
                      onChange={(e) => setEditDelivery(e.target.checked)}
                    />
                    Corregir los datos de entrega para este envío
                  </label>
                  {editDelivery ? (
                    <fieldset>
                      <legend>Corrección de entrega</legend>
                      <p>
                        Se conserva la dirección original del pedido y se
                        registra este cambio en el historial.
                      </p>
                      <div className="admin-fulfillment-grid">
                        {(
                          [
                            'name',
                            'email',
                            'phone',
                            'line1',
                            'line2',
                            'city',
                            'state',
                            'postalCode',
                          ] as const
                        ).map((key) => (
                          <label key={key}>
                            {
                              {
                                name: 'Destinatario',
                                email: 'Correo',
                                phone: 'Teléfono',
                                line1: 'Calle y número',
                                line2: 'Departamento / edificio',
                                city: 'Ciudad',
                                state: 'Estado',
                                postalCode: 'Código postal',
                              }[key]
                            }
                            <input
                              type={
                                key === 'email'
                                  ? 'email'
                                  : key === 'phone'
                                    ? 'tel'
                                    : 'text'
                              }
                              value={delivery[key]}
                              maxLength={key === 'email' ? 254 : 180}
                              required={key !== 'line2'}
                              onChange={(e) =>
                                setDelivery({
                                  ...delivery,
                                  [key]: e.target.value,
                                })
                              }
                            />
                          </label>
                        ))}
                        <label>
                          País
                          <select
                            value={delivery.country}
                            onChange={(e) =>
                              setDelivery({
                                ...delivery,
                                country: e.target.value as 'MX' | 'US',
                              })
                            }
                          >
                            <option value="MX">México</option>
                            <option value="US">Estados Unidos</option>
                          </select>
                        </label>
                      </div>
                    </fieldset>
                  ) : null}
                  {draft.status === 'cancelled' ? (
                    <p className="admin-orders-mode-note">
                      La cancelación logística no reembolsa el pago. Los
                      reembolsos se gestionan en Stripe.
                    </p>
                  ) : null}
                </fieldset>
                {error ? (
                  <p role="alert" className="admin-form-error">
                    {error}
                  </p>
                ) : null}
                {notice ? (
                  <output className="admin-form-success">{notice}</output>
                ) : null}
                <button
                  className="button button-dark"
                  type="submit"
                  disabled={busy || !hasChanges}
                >
                  {busy ? 'Guardando…' : 'Guardar cambios del pedido'}
                </button>
                <p className="admin-order-save-note">
                  Pago confirmado: {time(order.paid_at)} · Enviado:{' '}
                  {time(order.shipped_at)} · Entregado:{' '}
                  {time(order.delivered_at)}
                </p>
              </form>
              <section className="admin-order-history">
                <h3>Historial de cambios</h3>
                {order.activity.length ? (
                  order.activity.map((event) => (
                    <article key={event.id}>
                      <strong>
                        {fulfillmentLabels[
                          event.next_status as FulfillmentStatus
                        ] || event.action}
                      </strong>
                      <span>
                        {time(event.created_at)} · {event.actor}
                      </span>
                      <small>
                        {event.changed_fields
                          .map(
                            (k) =>
                              ({
                                status: 'Estado',
                                carrier: 'Transportista',
                                tracking_number: 'Seguimiento',
                                tracking_url: 'Enlace',
                                notes: 'Notas',
                                delivery_override: 'Dirección',
                              })[k] || k,
                          )
                          .join(' · ')}
                      </small>
                    </article>
                  ))
                ) : (
                  <p>Todavía no hay cambios de preparación.</p>
                )}
              </section>
              <div id="admin-packing-slip">
                <h1>CUATESFARMZ / PREPARACIÓN</h1>
                <p>
                  Orden {order.id} · {time(order.created_at)}
                </p>
                {order.mode === 'test' ? <h2>PRUEBA — NO ENVIAR</h2> : null}
                {recipient ? (
                  <>
                    <h2>{recipient.name}</h2>
                    <p>
                      {recipient.address.line1}
                      <br />
                      {recipient.address.line2}
                      <br />
                      {recipient.address.postal_code} {recipient.address.city}
                      <br />
                      {recipient.address.state}, {recipient.address.country}
                      <br />
                      {recipient.phone}
                      <br />
                      {recipient.email}
                    </p>
                  </>
                ) : null}
                <h2>Contenido</h2>
                {order.items.map((item, index) => (
                  <div key={index}>
                    <p>
                      ☐ {item.quantity} × {item.product_name}
                    </p>
                    {item.contents.map((c) => (
                      <p key={c.slug}>
                        —{' '}
                        {c.presentation === 'included' ? (
                          c.name
                        ) : (
                          <>
                            {c.quantity * item.quantity} × {c.name} /{' '}
                            {getBundlePresentationLabel(c.presentation)}
                          </>
                        )}
                      </p>
                    ))}
                  </div>
                ))}
                <p>
                  Transportista: {order.carrier || '—'} · Seguimiento:{' '}
                  {order.tracking_number || '—'}
                </p>
                <p>Notas internas: {order.notes || '—'}</p>
              </div>
            </>
          ) : selected ? (
            <div className="admin-order-empty">
              <h2>No se pudo abrir el pedido</h2>
              <p>Comprueba la conexión y vuelve a intentarlo.</p>
              <button
                className="admin-secondary-button"
                type="button"
                onClick={() => setDetailReload((v) => v + 1)}
              >
                Reintentar
              </button>
              <button
                className="admin-text-button"
                type="button"
                onClick={() => void choose(null)}
              >
                Volver a pedidos
              </button>
            </div>
          ) : (
            <div className="admin-order-empty">
              <Package size={36} />
              <h2>Selecciona un pedido</h2>
              <p>
                Aquí verás el destinatario, la dirección completa, los productos
                y el seguimiento.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
