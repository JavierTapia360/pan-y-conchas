'use client';

import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { ProductCard } from '@/components/product-card';
import { useLanguage } from '@/components/language-context';
import { useCatalog } from '@/hooks/use-catalog';
import Link from '@/components/static-link';

export function CatalogPage() {
  const { copy, language } = useLanguage();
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
            <Link
              className="button button-dark"
              href="/flower/test-run"
              prefetch={false}
            >
              {language === 'es' ? 'Armar Test Run' : 'Build a Test Run'}
            </Link>
          </div>
        </header>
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
