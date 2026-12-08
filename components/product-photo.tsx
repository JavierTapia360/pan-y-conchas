'use client';
import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { productLogos } from '@/data/product-logos';
import dimensions from '@/data/photo-dimensions.json';

export function ProductPhoto({
  src,
  slug,
  alt,
  sizes,
  priority = false,
  fit = 'contain',
}: {
  src: string;
  slug: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  fit?: 'contain' | 'cover';
}) {
  const known = (dimensions as Record<string, number[]>)[src];
  const [ratio, setRatio] = useState(known ? known[0] / known[1] : 1);
  const logo = productLogos[slug];
  return (
    <span className={`variety-photo variety-photo--${fit}`}>
      <span
        className="variety-photo-frame"
        style={{ '--photo-ratio': ratio } as CSSProperties}
      >
        <Image
          className="variety-photo-image"
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          onLoad={(event) => {
            const image = event.currentTarget;
            if (image.naturalHeight)
              setRatio(image.naturalWidth / image.naturalHeight);
          }}
        />
        {logo ? (
          <span className="variety-photo-mark" aria-hidden="true">
            <Image
              className="variety-photo-logo"
              src={logo}
              alt=""
              width={320}
              height={260}
              sizes="(max-width: 700px) 25vw, 160px"
            />
          </span>
        ) : null}
      </span>
    </span>
  );
}
