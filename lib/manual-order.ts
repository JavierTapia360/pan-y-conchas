import {
  TEST_RUN_SAMPLES_PER_PACK,
  getCatalogPresentationLabel,
  type CatalogPresentation,
} from '@/data/catalog-cart';
import { getWaxPackPrice } from '@/data/wax';
import type { Language } from '@/lib/language';

export const ORDER_MINIMUM_CENTS = 20000;
export const ORDER_SHIPPING_CENTS = 3000;
export const MAX_ORDER_LINE_QUANTITY = 99;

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

  const discountPercent = pieceCount >= 10 ? 12 : pieceCount >= 5 ? 15 : 0;
  const discountCents = Math.round(
    (pieceSubtotalCents * discountPercent) / 100,
  );
  const afterDiscountCents = subtotalCents - discountCents - waxSavingsCents;
  const shippingCents = lines.length ? ORDER_SHIPPING_CENTS : 0;
  return {
    subtotalCents,
    discountPercent,
    discountCents,
    waxSavingsCents,
    shippingCents,
    totalCents: afterDiscountCents + shippingCents,
    remainingMinimumCents: Math.max(
      0,
      ORDER_MINIMUM_CENTS - afterDiscountCents,
    ),
    remainingSamples:
      (TEST_RUN_SAMPLES_PER_PACK - (sampleCount % TEST_RUN_SAMPLES_PER_PACK)) %
      TEST_RUN_SAMPLES_PER_PACK,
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
