'use client';

import Image from 'next/image';
import { Star } from 'lucide-react';
import { useLanguage } from '@/components/language-context';
import { assets } from '@/data/assets';

export function HolidayLights() {
  return (
    <div className="holiday-lights" aria-hidden="true">
      <svg viewBox="0 0 1200 30" preserveAspectRatio="none">
        <path
          d="M0 3 Q150 34 300 3 Q450 34 600 3 Q750 34 900 3 Q1050 34 1200 3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
      {Array.from({ length: 18 }, (_, index) => (
        <i key={index} />
      ))}
    </div>
  );
}

/* Small, flat cut-paper illustrations. Fixed placements avoid moving layouts. */
function ChristmasTree() {
  return (
    <svg viewBox="0 0 130 188" fill="none" focusable="false">
      <path
        d="M58 147h16l4 31-23 2z"
        fill="#8b503b"
        stroke="#fffbf3"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M64 21 36 62l15-2-29 41 18-3-29 48c31 14 77 14 111-2L90 99l16 2-31-42 17 2z"
        fill="#195c43"
        stroke="#fffbf3"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="m63 34-8 26 18 2-26 37 25-2-26 47c21 4 41 1 58-3L78 99l14 1-28-39 14 2z"
        fill="#2a7b50"
      />
      <path
        d="m66 5 5 10 12 2-9 8 2 12-10-6-11 5 3-12-9-8 12-1z"
        fill="#efc55c"
        stroke="#fffbf3"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="m42 78 38 11M32 117c20 7 39 12 62 12"
        stroke="#e9c271"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="58" cy="61" r="5" fill="#f3504e" />
      <circle cx="78" cy="106" r="6" fill="#f3504e" />
      <circle cx="42" cy="137" r="6" fill="#e9c271" />
      <circle cx="93" cy="145" r="5" fill="#f3504e" />
    </svg>
  );
}

function ChristmasGifts() {
  return (
    <svg viewBox="0 0 172 142" fill="none" focusable="false">
      <g transform="rotate(-8 52 88)">
        <path
          d="M12 63h83v65H12z"
          fill="#c7303c"
          stroke="#fffbf3"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M8 53h91v21H8z"
          fill="#e34b4f"
          stroke="#fffbf3"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M45 55h17v73H45z" fill="#efc55c" />
        <path
          d="M53 54C13 51 24 16 42 32l11 22c2-37 33-37 26-18-3 9-14 15-26 18Z"
          fill="#efc55c"
          stroke="#fffbf3"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="m23 89 9 2m39 12 10 2m-56 11 8 2"
          stroke="#ec9891"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <g transform="rotate(7 123 99)">
        <path
          d="M91 82h68v51H91z"
          fill="#e9c271"
          stroke="#fffbf3"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M87 73h76v17H87z"
          fill="#f6db95"
          stroke="#fffbf3"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M117 75h14v58h-14z" fill="#195c43" />
        <path
          d="M124 74c-35-3-29-28-14-20l14 20c0-30 27-32 24-17-2 8-13 15-24 17Z"
          fill="#2a7b50"
          stroke="#fffbf3"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M98 101h9m33 15h9"
          stroke="#b57f40"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function HolidaySprinkle({
  kind = 'tree',
  placement,
}: {
  kind?: 'tree' | 'gifts';
  placement: string;
}) {
  return (
    <span
      className={`holiday-sticker holiday-sticker-${placement}`}
      aria-hidden="true"
    >
      {kind === 'tree' ? <ChristmasTree /> : <ChristmasGifts />}
    </span>
  );
}

export function HolidayWelcome() {
  const { copy, language } = useLanguage();
  return (
    <section className="holiday-welcome" aria-labelledby="holiday-title">
      <div className="holiday-welcome-copy">
        <p className="section-kicker">{copy.holiday.eyebrow}</p>
        <h2 id="holiday-title">{copy.holiday.title}</h2>
        <p>{copy.holiday.body}</p>
      </div>
      <div className="holiday-logo-poster">
        <Image
          src={assets.extras.logo}
          alt={
            language === 'es'
              ? 'CUATESFARMZ, edición de Navidad'
              : 'CUATESFARMZ, Christmas edition'
          }
          width={1254}
          height={1254}
          sizes="(max-width: 700px) 65vw, 350px"
        />
      </div>
      <HolidaySprinkle placement="welcome-tree" />
      <HolidaySprinkle kind="gifts" placement="welcome-gifts" />
      <span
        className="holiday-poster-star holiday-poster-star-one"
        aria-hidden="true"
      >
        ✦
      </span>
      <span
        className="holiday-poster-star holiday-poster-star-two"
        aria-hidden="true"
      >
        ✦
      </span>
    </section>
  );
}

function GingerbreadCookie() {
  return (
    <svg
      className="holiday-cookie"
      viewBox="0 0 58 76"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M29 4c9 0 15 7 15 15 0 5-2 9-6 12l13 7c7 4 2 14-4 12l-9-5 8 19c4 10-10 13-14 3l-3-9-4 10c-4 9-18 5-13-5l8-18-9 5C4 53-1 42 6 38l14-7c-4-3-6-7-6-12C14 11 20 4 29 4Z"
        fill="#b8753e"
        stroke="#fff0cf"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="m10 41 5 5m29-6-4 6M16 62l7 3m12-2 7-3"
        stroke="#fff0cf"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="19" r="1.7" fill="#4b2b20" />
      <circle cx="34" cy="19" r="1.7" fill="#4b2b20" />
      <path
        d="M23 25q6 6 12 0"
        stroke="#fff0cf"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path d="m29 35-8-4v9l8-4 8 4v-9z" fill="#ee5351" />
      <circle cx="29" cy="36" r="2" fill="#f4cd78" />
      <circle cx="29" cy="45" r="2.5" fill="#194e3a" />
      <circle cx="29" cy="53" r="2.5" fill="#194e3a" />
    </svg>
  );
}

export function HolidayGreeting({ footer = false }: { footer?: boolean }) {
  const { copy } = useLanguage();
  return (
    <p className={footer ? 'holiday-footer-greeting' : 'holiday-greeting'}>
      {footer ? <Star size={15} aria-hidden="true" /> : <GingerbreadCookie />}
      {footer ? copy.holiday.footer : copy.holiday.message}
      {footer ? <Star size={15} aria-hidden="true" /> : <GingerbreadCookie />}
    </p>
  );
}
