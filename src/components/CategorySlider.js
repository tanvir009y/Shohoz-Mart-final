'use client';

import React from 'react';
import Link from 'next/link';

export default function CategorySlider({ categories = [] }) {
  const sortedCategories = [...categories].sort(
    (a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999)
  );

  if (sortedCategories.length === 0) return null;

  return (
    <section aria-label="Shop by Category">
      <div className="section-head">
        <h2 className="section-title">Shop by Category</h2>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Swipe →</span>
      </div>

      <div className="category-scroll">
        {sortedCategories.map((cat) => (
          <Link key={cat.id} href={`/category/${cat.id}`} className="category-card">
            {Number(cat.discount) > 0 && (
              <span className="category-badge">{cat.discount}% OFF</span>
            )}
            <img
              src={cat.imageUrl || '/logo.png'}
              alt={cat.name}
              className="category-img"
            />
            <div className="category-name">{cat.name}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}