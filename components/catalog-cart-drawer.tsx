'use client';

import Image from 'next/image';
import { ProductPhoto } from '@/components/product-photo';
import { PromotionArtwork } from '@/components/promotion-artwork';
import Link from '@/components/static-link';
import {
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import {
  getCatalogPresentationLabel,
  getCatalogStockLimit,
  isCatalogPresentationAvailable,
} from '@/data/catalog-cart';
import { useLanguage } from '@/components/language-context';
import { MAX_ORDER_LINE_QUANTITY } from '@/lib/manual-order';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export function CatalogCartDrawer() {
  const { copy, language } = useLanguage();
  const {
    lines,
    count,
    subtotalCents,
    discountCents,
    discountPercent,
    waxSavingsCents,
    shippingCents,
    totalCents,
    open,
    setOpen,
    remove,
    setQuantity,
    clear,
  } = useCatalogCart();
  const currency = new Intl.NumberFormat(
    language === 'es' ? 'es-US' : 'en-US',
    {
      style: 'currency',
      currency: 'USD',
    },
  );
  const es = language === 'es';

  return (
    <Sheet open={open} onOpenChange={setOpen} modal="trap-focus">
      <SheetTrigger
        className="catalog-cart-trigger"
        aria-label={copy.cart.open}
      >
        <ShoppingCart aria-hidden="true" />
        <span>{copy.cart.short}</span>
        {count > 0 && <b aria-label={`${count} ${copy.cart.units}`}>{count}</b>}
      </SheetTrigger>
      <SheetContent
        className="catalog-cart-sheet"
        side="right"
        showCloseButton={false}
      >
        <SheetHeader>
          <p className="section-kicker">CUATESFARMZ / CART</p>
          <SheetTitle>{copy.cart.title}</SheetTitle>
          <SheetDescription>{copy.cart.description}</SheetDescription>
          <SheetClose
            className="catalog-cart-close"
            aria-label={copy.cart.close}
          >
            <X aria-hidden="true" />
          </SheetClose>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="catalog-cart-empty">
            <ShoppingBag aria-hidden="true" />
            <h3>{copy.cart.empty}</h3>
            <p>{copy.cart.emptyBody}</p>
          </div>
        ) : (
          <div className="catalog-cart-lines" aria-label={copy.cart.title}>
            {lines.map(
              ({ product, presentation, quantity, unitPriceCents: price }) => {
                const stock = getCatalogStockLimit(product, presentation);
                const available = isCatalogPresentationAvailable(
                  product,
                  presentation,
                );
                const presentationLabel = getCatalogPresentationLabel(
                  presentation,
                  language,
                );
                return (
                  <article key={`${product.slug}:${presentation}`}>
                    <Link
                      prefetch={false}
                      href={
                        presentation === 'testRunSample'
                          ? '/flower/test-run'
                          : product.href
                      }
                      onClick={() => setOpen(false)}
                    >
                      <span className="catalog-line-art">
                        {product.promotion?.gallery?.length ? (
                          <PromotionArtwork
                            promotion={product.promotion}
                            alt=""
                            sizes="112px"
                          />
                        ) : product.kind === 'flower' ? (
                          <ProductPhoto
                            src={product.images[0]}
                            slug={product.slug}
                            alt=""
                            sizes="112px"
                          />
                        ) : (
                          <Image
                            src={product.images[0]}
                            alt=""
                            fill
                            sizes="112px"
                          />
                        )}
                      </span>
                    </Link>
                    <div>
                      <p>
                        {available
                          ? copy.status.available
                          : copy.status.soldOut}
                      </p>
                      <h3>{product.name}</h3>
                      <span className="catalog-cart-presentation">
                        {copy.cart.presentation}: <b>{presentationLabel}</b>
                      </span>
                      <strong>{currency.format(price / 100)}</strong>
                      <div className="catalog-cart-quantity">
                        <button
                          onClick={() =>
                            setQuantity(
                              product.slug,
                              presentation,
                              quantity - 1,
                            )
                          }
                          disabled={quantity <= 0}
                          aria-label={`${copy.cart.decrease} ${product.name}`}
                        >
                          <Minus aria-hidden="true" />
                        </button>
                        <output
                          aria-label={`${copy.cart.quantity}: ${quantity}`}
                        >
                          {quantity}
                        </output>
                        <button
                          onClick={() =>
                            setQuantity(
                              product.slug,
                              presentation,
                              quantity + 1,
                            )
                          }
                          disabled={
                            !available ||
                            quantity >= (stock ?? MAX_ORDER_LINE_QUANTITY)
                          }
                          aria-label={`${copy.cart.increase} ${product.name} ${presentationLabel}`}
                        >
                          <Plus aria-hidden="true" />
                        </button>
                      </div>
                      {stock !== null && quantity >= stock && (
                        <small>
                          {copy.cart.onlyAvailable.replace(
                            '{stock}',
                            String(stock),
                          )}
                        </small>
                      )}
                    </div>
                    <button
                      className="catalog-cart-remove"
                      onClick={() => remove(product.slug, presentation)}
                      aria-label={`${copy.cart.remove} ${product.name}`}
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  </article>
                );
              },
            )}
          </div>
        )}

        <SheetFooter>
          {lines.length > 0 ? (
            <>
              <div className="catalog-cart-summary">
                <span>{copy.cart.subtotal}</span>
                <strong>{currency.format(subtotalCents / 100)}</strong>
                {discountCents > 0 && (
                  <>
                    <span>
                      {es ? 'Descuento por piezas' : 'Piece discount'} (
                      {discountPercent} %)
                    </span>
                    <strong>−{currency.format(discountCents / 100)}</strong>
                  </>
                )}
                {waxSavingsCents > 0 && (
                  <>
                    <span>{es ? 'Ahorro por packs' : 'Pack savings'}</span>
                    <strong>−{currency.format(waxSavingsCents / 100)}</strong>
                  </>
                )}
                <span>
                  {shippingCents === 0
                    ? copy.cart.shippingIncluded
                    : copy.cart.standardShipping}
                </span>
                <strong>{currency.format(shippingCents / 100)}</strong>
                <span className="catalog-grand-total">{copy.cart.total}</span>
                <strong className="catalog-grand-total">
                  {currency.format(totalCents / 100)}
                </strong>
              </div>
              <AlertDialog>
                <AlertDialogTrigger className="catalog-cart-clear">
                  {copy.cart.clear}
                </AlertDialogTrigger>
                <AlertDialogContent
                  className="catalog-cart-alert"
                  overlayClassName="catalog-cart-alert-overlay"
                >
                  <AlertDialogHeader>
                    <AlertDialogTitle>{copy.cart.clearTitle}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {copy.cart.clearBody}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{copy.cart.cancel}</AlertDialogCancel>
                    <AlertDialogAction onClick={clear}>
                      {copy.cart.clearConfirm}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Link
                prefetch={false}
                className="button button-dark"
                href="/cart"
                onClick={() => setOpen(false)}
              >
                {copy.cart.proceed}
              </Link>
              <Link
                prefetch={false}
                className="button button-outline"
                href="/flower"
                onClick={() => setOpen(false)}
              >
                <ShoppingCart aria-hidden="true" />
                {copy.cart.addMore}
              </Link>
            </>
          ) : (
            <Link
              prefetch={false}
              className="button button-red"
              href="/flower"
              onClick={() => setOpen(false)}
            >
              <ShoppingBag aria-hidden="true" />
              {copy.cart.emptyContinue}
            </Link>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
