'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard';

export default function CategoryPage() {
  const { id } = useParams();
  const [category, setCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch('/api/categories').then((r) => r.json()),
      fetch('/api/products').then((r) => r.json()),
    ])
      .then(([catRes, prodRes]) => {
        const foundCat = (catRes.data || []).find((c) => c.id === id);
        setCategory(foundCat || null);

        const filtered = (prodRes.data || [])
          .filter(
            (p) =>
              p.categoryId === id ||
              (foundCat && p.categoryName?.toLowerCase() === foundCat.name?.toLowerCase())
          )
          .sort((a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999));

        setProducts(filtered);
      })
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <main className="container" style={{ paddingTop: 16 }}>
      <div style={{ marginBottom: 14 }}>
        <Link href="/" style={{ color: 'var(--green-main)', fontWeight: 700, fontSize: '0.9rem' }}>
          ← Back to Home
        </Link>
      </div>

      <div
        style={{
          background: 'var(--white)',
          border: '1px solid var(--green-border)',
          borderRadius: 16,
          padding: 16,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          marginBottom: 18,
        }}
      >
        {category?.imageUrl && (
          <img
            src={category.imageUrl}
            alt={category.name}
            style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover' }}
          />
        )}
        <div>
          <h1 style={{ fontSize: '1.35rem', color: 'var(--green-dark)' }}>
            {category ? category.name : 'Category Products'}
          </h1>
          {Number(category?.discount) > 0 && (
            <span style={{ color: 'var(--lime-accent)', fontWeight: 800, fontSize: '0.88rem' }}>
              Flat {category.discount}% Category Discount Applied
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Loading category items...</p>
      ) : products.length === 0 ? (
        <p style={{ color: 'var(--text-muted)' }}>No products found in this category yet.</p>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              categoryDiscount={Number(category?.discount || 0)}
            />
          ))}
        </div>
      )}
    </main>
  );
}