export const fulfillmentStatuses = [
  'unfulfilled',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
] as const;
export type FulfillmentStatus = (typeof fulfillmentStatuses)[number];
export const fulfillmentLabels: Record<FulfillmentStatus, string> = {
  unfulfilled: 'Por preparar',
  preparing: 'En preparación',
  shipped: 'Enviado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};
export const paymentLabels: Record<string, string> = {
  paid: 'Pagado',
  pending: 'Pendiente de pago',
  expired: 'Pago vencido',
};
export type OrderAddress = {
  line1: string;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country: string;
};
export type OrderDelivery = {
  name: string;
  email: string;
  phone: string;
  address: OrderAddress;
};
export type OrderSummary = {
  id: string;
  mode: 'test' | 'live';
  status: string;
  currency: string;
  total_cents: number;
  subtotal_cents: number;
  shipping_cents: number;
  created_at: string;
  paid_at: string | null;
  customer_name: string | null;
  customer_email: string | null;
  shipping_name: string | null;
  city: string | null;
  country: string | null;
  fulfillment_status: FulfillmentStatus;
  carrier: string;
  tracking_number: string;
  version: number;
};
export type OrderDetail = OrderSummary & {
  customer_phone: string | null;
  shipping_address: OrderAddress | null;
  stripe_payment_intent_id: string | null;
  notes: string;
  tracking_url: string;
  shipped_at: string | null;
  delivered_at: string | null;
  delivery_override: OrderDelivery | null;
  items: {
    product_slug: string;
    product_name: string;
    presentation: string;
    quantity: number;
    unit_price_cents: number;
    contents: {
      slug: string;
      name: string;
      presentation: string;
      quantity: number;
    }[];
  }[];
  activity: {
    id: string;
    actor: string;
    action: string;
    previous_status: string | null;
    next_status: string | null;
    changed_fields: string[];
    created_at: string;
  }[];
};
export type OrderList = {
  orders: OrderSummary[];
  total: number;
  page: number;
  pageSize: number;
  stats: {
    paid: number;
    pending: number;
    awaiting: number;
    shipped: number;
    collected: number;
  };
};
export const adminMoney = (cents: number) =>
  new Intl.NumberFormat('es-US', { style: 'currency', currency: 'USD' }).format(
    cents / 100,
  );
export function effectiveDelivery(order: OrderDetail): OrderDelivery | null {
  return (
    order.delivery_override ||
    (order.shipping_address
      ? {
          name: order.shipping_name || order.customer_name || '',
          email: order.customer_email || '',
          phone: order.customer_phone || '',
          address: order.shipping_address,
        }
      : null)
  );
}
