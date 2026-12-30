'use client';

import Image from 'next/image';
import { useState } from 'react';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { useLanguage } from '@/components/language-context';
import { useCatalogCart } from '@/components/catalog-cart-provider';
import { sluggersProduct, waxPackPrices } from '@/data/wax';

export function WaxPage() {
  const { copy, language } = useLanguage();
  const { add } = useCatalogCart();
  const [active, setActive] = useState(0);
  const es = language === 'es';
  const currency = new Intl.NumberFormat(es ? 'es-US' : 'en-US', {
    style: 'currency',
    currency: 'USD',
  });
  const images = sluggersProduct.images;
  return (
    <div className="wax-page">
      <SiteHeader />
      <main>
        <section className="wax-hero">
          <div>
            <p className="section-kicker">CUATESFARMZ / WAX</p>
            <h1 className="wax-product-name">Sluggers Super Switch</h1>
            <p>
              {es
                ? '3 g por unidad · 5 unidades por pack'
                : '3 g per unit · 5 units per pack'}
            </p>
            <dl
              className="wax-pack-prices"
              aria-label={
                es ? 'Precio por pack en USD' : 'Price per pack in USD'
              }
            >
              {waxPackPrices.map(({ minimum, unitPriceCents }, index) => {
                const next = waxPackPrices[index + 1]?.minimum;
                return (
                  <div key={minimum}>
                    <dt>
                      {next ? `${minimum}–${next - 1}` : `${minimum}+`} packs
                    </dt>
                    <dd>{currency.format(unitPriceCents / 100)} / pack</dd>
                  </div>
                );
              })}
            </dl>
            <button
              type="button"
              className="button button-red"
              onClick={() => add(sluggersProduct, 'waxPack')}
            >
              {es ? 'Añadir un pack al carrito' : 'Add one pack to cart'}
            </button>
          </div>
          <div className="wax-hero-image">
            <Image
              src={images[0]}
              alt="Sluggers Super Switch 3G"
              fill
              priority
              sizes="(max-width: 800px) 100vw, 55vw"
            />
          </div>
        </section>
        <section className="wax-gallery">
          <div className="section-heading">
            <h2>{copy.wax.gallery}</h2>
          </div>
          <div className={`wax-main sluggers-view sluggers-view-${active}`}>
            <Image
              src={images[active]}
              alt={`${sluggersProduct.name} · ${active + 1}`}
              fill
              sizes="90vw"
            />
          </div>
          <div className="wax-thumbs">
            {images.map((image, index) => (
              <button
                type="button"
                key={image}
                onClick={() => setActive(index)}
                className={index === active ? 'active' : ''}
                aria-pressed={index === active}
                aria-label={`${es ? 'Ver foto' : 'View photo'} ${index + 1}`}
              >
                <span className={`sluggers-view sluggers-view-${index}`}>
                  <Image src={image} alt="" fill sizes="140px" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
