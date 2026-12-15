'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { addToCart } = useCart();
  const [product, setProduct] = useState(null);
  const [categoryDiscount, setCategoryDiscount] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch('/api/products', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/categories', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([prodRes, catRes]) => {
        const found = (prodRes.data || []).find((p) => String(p.id) === String(id));
        setProduct(found || null);
        if (found?.categoryId) {
          const cat = (catRes.data || []).find((c) => String(c.id) === String(found.categoryId));
          setCategoryDiscount(Number(cat?.discount || 0));
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <main className="container" style={{ paddingTop: 24 }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading product details...</p>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="container" style={{ paddingTop: 24 }}>
        <p>Product not found.</p>
        <Link href="/" style={{ color: 'var(--green-main)', fontWeight: 700 }}>
          ← Return to Home
        </Link>
      </main>
    );
  }

  const productDiscount = Number(product.discount || 0);
  const effectiveDiscount = productDiscount > 0 ? productDiscount : categoryDiscount;
  const originalPrice = Number(product.price || 0);
  const finalPrice = Math.round(originalPrice - (originalPrice * effectiveDiscount) / 100);
  const outOfStock = Number(product.stock ?? product.quantity ?? 0) <= 0;
  const stockCount = Number(product.stock ?? product.quantity ?? 0);
  const descriptionText = product.description || product.details || 'Fresh quality grocery item sourced and delivered by Shohoz Mart.';

  return (
    <main className="container" style={{ paddingTop: 16 }}>
      <div style={{ marginBottom: 14 }}>
        <Link href="/" style={{ color: 'var(--green-main)', fontWeight: 700, fontSize: '0.9rem' }}>
          ← Back to Shop
        </Link>
      </div>

      <div
        style={{
          background: 'var(--white)',
          border: '1px solid var(--green-border)',
          borderRadius: 18,
          padding: 20,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 24,
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div
          style={{
            position: 'relative',
            background: 'var(--green-tint)',
            borderRadius: 14,
            overflow: 'hidden',
            aspectRatio: '1 / 1',
          }}
        >
          {effectiveDiscount > 0 && (
            <span className="discount-tag" style={{ fontSize: '0.85rem', padding: '5px 10px' }}>
              {effectiveDiscount}% OFF
            </span>
          )}
          <img
            src={product.imageUrl || '/logo.png'}
            alt={product.name || 'Product'}
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/logo.png';
            }}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {product.categoryName && (
            <Link
              href={product.categoryId ? `/category/${product.categoryId}` : '/'}
              style={{
                display: 'inline-block',
                width: 'fit-content',
                background: 'var(--green-tint)',
                color: 'var(--green-dark)',
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: '0.8rem',
                fontWeight: 700,
                marginBottom: 10,
              }}
            >
              {product.categoryName}
            </Link>
          )}

          <h1 style={{ fontSize: '1.55rem', color: 'var(--text-dark)', marginBottom: 10 }}>
            {product.name}
          </h1>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 14 }}>
            <span style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--green-dark)' }}>
              ৳{finalPrice}
            </span>
            {effectiveDiscount > 0 && (
              <>
                <span style={{ fontSize: '1.05rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                  ৳{originalPrice}
                </span>
                <span style={{ color: 'var(--lime-accent)', fontWeight: 800, fontSize: '0.9rem' }}>
                  Save ৳{originalPrice - finalPrice}
                </span>
              </>
            )}
          </div>

          <p
            style={{
              fontSize: '0.88rem',
              fontWeight: 700,
              color: outOfStock ? 'var(--danger)' : 'var(--green-main)',
              marginBottom: 16,
            }}
          >
            {outOfStock ? '● Currently Out of Stock' : `● In Stock (${stockCount} available)`}
          </p>

          <p style={{ color: '#334155', fontSize: '0.95rem', marginBottom: 22, whiteSpace: 'pre-line' }}>
            {descriptionText}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, maxWidth: 360 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                border: '1.5px solid var(--green-main)',
                borderRadius: 10,
                overflow: 'hidden',
              }}
            >
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                style={{ padding: '10px 14px', border: 'none', background: 'var(--green-tint)', fontWeight: 800, cursor: 'pointer' }}
              >
                −
              </button>
              <span style={{ padding: '0 14px', fontWeight: 800 }}>{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => q + 1)}
                style={{ padding: '10px 14px', border: 'none', background: 'var(--green-tint)', fontWeight: 800, cursor: 'pointer' }}
              >
                +
              </button>
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={outOfStock}
              onClick={(e) => addToCart({ ...product, effectiveDiscount }, qty, e)}
            >
              {outOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}