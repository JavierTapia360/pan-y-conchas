import {
  TEST_RUN_MINIMUM_SAMPLES,
  getCatalogPresentationLabel,
  type CatalogPresentation,
} from '@/data/catalog-cart';
import { getWaxPackPrice } from '@/data/wax';
import type { Language } from '@/lib/language';

export const ORDER_MINIMUM_CENTS = 20000;
export const ORDER_SHIPPING_CENTS = 3000;
export const MAX_ORDER_LINE_QUANTITY = 99;
// With the catalog price of $1,125 per piece, the ODS specifies $1,035
// per piece for 5–9 and $981 per piece for 10 or more.
export const PIECE_DISCOUNT_TIERS = [
  { minimum: 5, discountPerThousand: 80 },
  { minimum: 10, discountPerThousand: 128 },
] as const;

export function calculateManualOrder(
  lines: readonly {
    presentation: CatalogPresentation;
    quantity: number;
    unitPriceCents: number;
  }[],
) {
  let subtotalCents = 0;
  let pieceCount = 0;
  let pieceSubtotalCents = 0;
  let waxSavingsCents = 0;
  let sampleCount = 0;

  for (const { presentation, quantity, unitPriceCents } of lines) {
    const lineSubtotal = quantity * unitPriceCents;
    subtotalCents += lineSubtotal;
    if (presentation === 'piece') {
      pieceCount += quantity;
      pieceSubtotalCents += lineSubtotal;
    }
    if (presentation === 'testRunSample') sampleCount += quantity;
    if (presentation === 'waxPack') {
      waxSavingsCents +=
        (unitPriceCents - getWaxPackPrice(quantity)) * quantity;
    }
  }

  const tier = PIECE_DISCOUNT_TIERS.findLast(
    ({ minimum }) => pieceCount >= minimum,
  );
  const discountPerThousand = tier?.discountPerThousand ?? 0;
  const discountCents = Math.round(
    (pieceSubtotalCents * discountPerThousand) / 1000,
  );
  const afterDiscountCents = subtotalCents - discountCents - waxSavingsCents;
  const shippingCents = lines.length ? ORDER_SHIPPING_CENTS : 0;
  return {
    subtotalCents,
    discountPercent: discountPerThousand / 10,
    discountCents,
    waxSavingsCents,
    shippingCents,
    totalCents: afterDiscountCents + shippingCents,
    remainingMinimumCents: Math.max(
      0,
      ORDER_MINIMUM_CENTS - afterDiscountCents,
    ),
    remainingSamples:
      sampleCount > 0 ? Math.max(0, TEST_RUN_MINIMUM_SAMPLES - sampleCount) : 0,
  };
}

export function buildManualOrderDraft(
  lines: readonly {
    name: string;
    presentation: CatalogPresentation;
    quantity: number;
    unitPriceCents: number;
  }[],
  totals: ReturnType<typeof calculateManualOrder>,
  language: Language,
) {
  const es = language === 'es';
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  return [
    es ? 'CUATESFARMZ / SOLICITUD DE PEDIDO' : 'CUATESFARMZ / ORDER REQUEST',
    '',
    ...lines.map(
      ({ name, presentation, quantity, unitPriceCents }) =>
        `${quantity} × ${name} · ${getCatalogPresentationLabel(presentation, language)} · ${money(quantity * unitPriceCents)}`,
    ),
    '',
    `Subtotal: ${money(totals.subtotalCents)}`,
    ...(totals.discountCents > 0
      ? [
          `${es ? 'Descuento por piezas' : 'Piece discount'} (${totals.discountPercent}%): −${money(totals.discountCents)}`,
        ]
      : []),
    ...(totals.waxSavingsCents > 0
      ? [
          `${es ? 'Ahorro por packs' : 'Pack savings'}: −${money(totals.waxSavingsCents)}`,
        ]
      : []),
    `${es ? 'Envío' : 'Shipping'}: ${money(totals.shippingCents)}`,
    `Total: ${money(totals.totalCents)} USD`,
    '',
    es
      ? 'Quisiera confirmar existencias, dirección de entrega y pago por este chat.'
      : 'I would like to confirm stock, delivery address and payment in this chat.',
  ].join('\n');
}
