'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

export default function BannerSlider({ banners = [] }) {
  const sortedBanners = [...banners].sort(
    (a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999)
  );
  const [index, setIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState(null);

  useEffect(() => {
    if (sortedBanners.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % sortedBanners.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [sortedBanners.length]);

  if (sortedBanners.length === 0) return null;

  const handleTouchStart = (e) => setTouchStartX(e.touches[0].clientX);
  const handleTouchEnd = (e) => {
    if (touchStartX === null) return;
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (diff > 40) setIndex((prev) => (prev + 1) % sortedBanners.length);
    if (diff < -40) setIndex((prev) => (prev - 1 + sortedBanners.length) % sortedBanners.length);
    setTouchStartX(null);
  };

  return (
    <section className="banner-section" aria-label="Featured Promotions">
      <div
        className="banner-viewport"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="banner-track"
          style={{ transform: 'translateX(-' + (index * 100) + '%)' }}
        >
          {sortedBanners.map((banner) => {
            const rawHref = (banner.link || banner.clickLink || '').trim();
            const isExternal = rawHref.startsWith('http://') || rawHref.startsWith('https://');
            const href = !rawHref || rawHref === '#'
              ? '/'
              : isExternal || rawHref.startsWith('/')
              ? rawHref
              : '/' + rawHref;

            return isExternal ? (
              <a
                key={banner.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="banner-slide"
              >
                <img
                  src={banner.imageUrl || banner.image}
                  alt={banner.title || 'Shohoz Mart Offer'}
                  className="banner-img"
                />
              </a>
            ) : (
              <Link key={banner.id} href={href} className="banner-slide">
                <img
                  src={banner.imageUrl || banner.image}
                  alt={banner.title || 'Shohoz Mart Offer'}
                  className="banner-img"
                />
              </Link>
            );
          })}
        </div>

        {sortedBanners.length > 1 && (
          <div className="banner-dots">
            {sortedBanners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                className={'banner-dot ' + (i === index ? 'active' : '')}
                onClick={() => setIndex(i)}
                aria-label={'Banner ' + (i + 1)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}