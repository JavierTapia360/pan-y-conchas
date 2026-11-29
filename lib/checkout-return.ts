import type { CheckoutItem } from '@/lib/checkout-quote';

export const checkoutSnapshotKey = (sessionId: string) =>
  `gf_checkout_pending_${sessionId}`;

export function cartMatchesCheckout(
  items: readonly CheckoutItem[],
  snapshot: string | null,
) {
  if (!snapshot) return false;
  try {
    const saved = JSON.parse(snapshot) as CheckoutItem[];
    const normalized = (lines: readonly CheckoutItem[]) =>
      lines
        .map(
          ({ slug, presentation, quantity }) =>
            `${slug}:${presentation}:${quantity}`,
        )
        .sort();
    return (
      Array.isArray(saved) &&
      JSON.stringify(normalized(items)) === JSON.stringify(normalized(saved))
    );
  } catch {
    return false;
  }
}
