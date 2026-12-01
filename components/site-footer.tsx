'use client';

import Image from 'next/image';
import Link from '@/components/static-link';
import { useLanguage } from '@/components/language-context';
import { siteConfig } from '@/data/site';
import { assets } from '@/data/assets';
import { HolidayGreeting, HolidaySprinkle } from '@/components/holiday-details';

export function SiteFooter() {
  const { copy, language, setLanguage, siteSettings } = useLanguage();
  const instagram =
    siteSettings.instagram?.[language] || siteConfig.socials.instagram;
  const x = siteSettings.x?.[language];
  const contactEmail = siteSettings.contactEmail?.[language];
  return (
    <footer className="site-footer">
      <HolidayGreeting footer />
      <HolidaySprinkle placement="footer-tree" />
      <HolidaySprinkle kind="gifts" placement="footer-gifts" />
      <div className="footer-top">
        <Image
          src={assets.extras.logo}
          alt="CUATESFARMZ"
          width={1254}
          height={1254}
        />
        <p>
          {siteConfig.legalNotice.en}
          <br />
          {siteConfig.legalNotice.es}
        </p>
      </div>
      <div className="footer-grid">
        <div>
          <b>{copy.footer.catalog}</b>
          <Link prefetch={false} href="/flower">
            {copy.nav.flower}
          </Link>
          <Link prefetch={false} href="/wax">
            Wax
          </Link>
          <Link prefetch={false} href="/merch">
            Merch
          </Link>
        </div>
        <div>
          <b>{copy.footer.help}</b>
          <Link prefetch={false} href="/faq">
            {copy.footer.faq}
          </Link>
          <Link prefetch={false} href="/contact">
            {copy.nav.contact}
          </Link>
          <Link prefetch={false} href="/21-plus">
            {copy.footer.policy}
          </Link>
        </div>
        <div>
          <b>{copy.footer.language}</b>
          <button onClick={() => setLanguage('es')}>🇲🇽 ES</button>
          <button onClick={() => setLanguage('en')}>🇺🇸 EN</button>
        </div>
        <div>
          <b>{copy.footer.social}</b>
          {instagram ? (
            <a href={instagram} rel="noreferrer">
              Instagram
            </a>
          ) : null}
          {x ? (
            <a href={x} rel="noreferrer">
              X
            </a>
          ) : null}
          {contactEmail ? (
            <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
          ) : null}
          {!instagram && !x && !contactEmail ? (
            <span>{copy.footer.socialPending}</span>
          ) : null}
        </div>
      </div>
      <div className="footer-bottom">
        <p>
          © {new Date().getFullYear()} CUATESFARMZ. {copy.footer.rights}
        </p>
        <div>
          <Link prefetch={false} href="/privacy">
            {copy.footer.privacy}
          </Link>
          <Link prefetch={false} href="/terms">
            {copy.footer.terms}
          </Link>
        </div>
      </div>
    </footer>
  );
}
