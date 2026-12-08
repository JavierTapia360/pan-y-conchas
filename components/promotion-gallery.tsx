'use client';
import Image from 'next/image';
import { ProductPhoto } from '@/components/product-photo';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useLanguage } from '@/components/language-context';
import { PromotionArtwork } from '@/components/promotion-artwork';
import { promotionMedia } from '@/lib/promotion-media';
import type { PromotionSettings } from '@/data/promotion';
import type { Product } from '@/data/products';
export function PromotionGallery({
  promotion,
  products,
}: {
  promotion: PromotionSettings;
  products: readonly Product[];
}) {
  const { copy, language } = useLanguage();
  const media = promotionMedia(promotion, products);
  const [selected, setSelected] = useState(0);
  const [videoError, setVideoError] = useState(false);
  const index = selected < media.length ? selected : 0;
  const active = media[index];
  function select(next: number) {
    setVideoError(false);
    setSelected(next);
  }
  const title =
    active.kind === 'cover'
      ? promotion.names[language]
      : `${active.name} · ${active.kind === 'video' ? copy.product.videoItem : language === 'es' ? 'Foto' : 'Photo'}`;
  return (
    <section
      className="detail-gallery promotion-media-gallery"
      aria-label={copy.product.gallery}
    >
      <div
        className={`detail-main promotion-detail-image ${active.kind === 'video' ? 'detail-main-video' : ''}`}
      >
        {active.kind === 'cover' ? (
          <PromotionArtwork
            promotion={promotion}
            alt={`${promotion.names[language]}: ${promotion.descriptions[language]}`}
            priority
            sizes="(max-width: 900px) 100vw, 58vw"
          />
        ) : active.kind === 'photo' ? (
          <ProductPhoto
            slug={active.productSlug!}
            src={active.src}
            alt={title}
            sizes="(max-width: 900px) 100vw, 58vw"
          />
        ) : (
          <video
            key={active.src}
            src={active.src}
            poster={active.poster}
            controls
            playsInline
            preload="metadata"
            aria-label={title}
            onError={() => setVideoError(true)}
          >
            <track
              kind="captions"
              src="/assets/video-captions.vtt"
              srcLang={language}
              label={language === 'es' ? 'Sin diálogo' : 'No dialogue'}
              default
            />
          </video>
        )}
        {videoError ? (
          <p className="gallery-video-error" role="alert">
            {copy.actions.videoUnavailable}
          </p>
        ) : null}
      </div>
      {media.length > 1 ? (
        <>
          <div className="promotion-gallery-controls">
            <button
              type="button"
              aria-label={language === 'es' ? 'Anterior' : 'Previous'}
              onClick={() => select((index + media.length - 1) % media.length)}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <p aria-live="polite">
              {title}{' '}
              <span>
                {index + 1} / {media.length}
              </span>
            </p>
            <button
              type="button"
              aria-label={language === 'es' ? 'Siguiente' : 'Next'}
              onClick={() => select((index + 1) % media.length)}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
          <div className="thumb-rail promotion-media-thumbs">
            {media.map((item, position) => (
              <button
                key={`${item.kind}:${item.src}`}
                type="button"
                className={`${index === position ? 'active' : ''} ${item.kind === 'video' ? 'detail-video-thumb' : ''}`}
                aria-pressed={index === position}
                aria-label={`${item.kind === 'video' ? copy.product.videoItem : copy.product.gallery}: ${item.name || promotion.names[language]}, ${position + 1}`}
                onClick={() => select(position)}
              >
                {item.productSlug ? (
                  <ProductPhoto
                    src={item.kind === 'video' ? item.poster! : item.src}
                    slug={item.productSlug}
                    alt=""
                    sizes="110px"
                  />
                ) : (
                  <Image src={item.src} alt="" fill sizes="110px" />
                )}
                {item.kind === 'video' ? (
                  <span>
                    <Play aria-hidden="true" />
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
