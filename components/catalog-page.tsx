'use client';

import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { ProductCard } from '@/components/product-card';
import { useLanguage } from '@/components/language-context';
import { useCatalog } from '@/hooks/use-catalog';
import Link from '@/components/static-link';
import {
  TEST_RUN_MINIMUM_SAMPLES,
  TEST_RUN_SAMPLE_CENTS,
} from '@/data/catalog-cart';

export function CatalogPage() {
  const { copy, language } = useLanguage();
  const es = language === 'es';
  const samplePrice = new Intl.NumberFormat(es ? 'es-US' : 'en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(TEST_RUN_SAMPLE_CENTS / 100);
  const visible = useCatalog().filter((product) => !product.hidden);
  return (
    <>
      <SiteHeader />
      <main>
        <header className="page-hero catalog-hero">
          <p className="section-kicker">{copy.flower.kicker}</p>
          <h1>{copy.flower.title}</h1>
          <div className="catalog-hero-intro">
            <p>{copy.flower.intro}</p>
          </div>
        </header>
        <section
          className="catalog-test-run"
          aria-labelledby="catalog-test-run-title"
        >
          <div className="catalog-test-run-card">
            <div>
              <h2 id="catalog-test-run-title">Test Run</h2>
              <p>
                {es
                  ? `Elige al menos ${TEST_RUN_MINIMUM_SAMPLES} muestras a ${samplePrice} USD cada una. Combina las variedades disponibles o repite tu favorita.`
                  : `Choose at least ${TEST_RUN_MINIMUM_SAMPLES} samples at ${samplePrice} USD each. Mix the available varieties or repeat your favorite.`}
              </p>
            </div>
            <Link
              className="button button-dark"
              href="/flower/test-run"
              prefetch={false}
            >
              {es ? 'Armar Test Run' : 'Build a Test Run'}
            </Link>
          </div>
        </section>
        <section className="catalog-grid">
          {visible.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
