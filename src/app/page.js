'use client';

import React, { useEffect, useState } from 'react';
import BannerSlider from '@/components/BannerSlider';
import CategorySlider from '@/components/CategorySlider';
import ProductCard from '@/components/ProductCard';

async function safeFetchJson(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    const text = await res.text();
    if (!text || !text.trim()) {
      return { success: false, data: [] };
    }
    return JSON.parse(text);
  } catch {
    return { success: false, data: [] };
  }
}

export default function HomePage() {
  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      safeFetchJson('/api/banners'),
      safeFetchJson('/api/categories'),
      safeFetchJson('/api/products'),
    ])
      .then(([bRes, cRes, pRes]) => {
        if (bRes?.success) setBanners(bRes.data || []);
        if (cRes?.success) setCategories(cRes.data || []);
        if (pRes?.success) setProducts(pRes.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const categoryDiscountMap = categories.reduce((acc, c) => {
    acc[c.id] = Number(c.discount || 0);
    return acc;
  }, {});

  const sortedProducts = [...products].sort(
    (a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999)
  );

  return (
    <main className="container">
      <BannerSlider banners={banners} />
      <CategorySlider categories={categories} />

      <section aria-label="Popular Products">
        <div className="section-head">
          <h2 className="section-title">Fresh & Popular Groceries</h2>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            {sortedProducts.length} items
          </span>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)', padding: '24px 0' }}>Loading Shohoz Mart store...</p>
        ) : sortedProducts.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', padding: '24px 0' }}>
            No products added yet. Add products via <code>/api/products</code> or <code>/admin</code>.
          </p>
        ) : (
          <div className="product-grid">
            {sortedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categoryDiscount={categoryDiscountMap[product.categoryId] || 0}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}