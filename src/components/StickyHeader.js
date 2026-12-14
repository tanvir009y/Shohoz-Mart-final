'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import BrandLogo from './BrandLogo';

export default function StickyHeader() {
  const [query, setQuery] = useState('');
  const [allProducts, setAllProducts] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/products').then((r) => r.json()),
      fetch('/api/categories').then((r) => r.json()),
    ])
      .then(([prodRes, catRes]) => {
        if (prodRes.success) setAllProducts(prodRes.data || []);
        if (catRes.success) setAllCategories(catRes.data || []);
      })
      .catch(() => {});

    const handleClickOutside = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const trimmed = query.trim().toLowerCase();
  const matchedCategories = trimmed
    ? allCategories.filter((c) => c.name?.toLowerCase().includes(trimmed)).slice(0, 3)
    : [];
  const matchedProducts = trimmed
    ? allProducts
        .filter(
          (p) =>
            p.name?.toLowerCase().includes(trimmed) ||
            p.categoryName?.toLowerCase().includes(trimmed) ||
            p.details?.toLowerCase().includes(trimmed)
        )
        .slice(0, 6)
    : [];

  return (
    <>
      <header className="brand-bar">
        <div className="container brand-bar-inner">
          <BrandLogo />
          <span className="delivery-pill">⚡ Fast Grocery Delivery</span>
        </div>
      </header>

      <div className="sticky-search-wrap">
        <div className="container">
          <div className="search-box" ref={boxRef}>
            <div className="search-input-row">
              <span aria-hidden="true">🔍</span>
              <input
                type="search"
                className="search-input"
                placeholder="Search rice, oil, vegetables, snacks..."
                value={query}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowDropdown(true);
                }}
              />
              {query && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>

            {showDropdown && trimmed.length > 0 && (
              <div className="search-suggestions">
                {matchedCategories.map((cat) => (
                  <Link
                    key={`cat-${cat.id}`}
                    href={`/category/${cat.id}`}
                    className="suggestion-item"
                    onClick={() => setShowDropdown(false)}
                  >
                    <span style={{ background: 'var(--green-tint)', padding: '6px 10px', borderRadius: 8, fontWeight: 700, color: 'var(--green-dark)', fontSize: '0.8rem' }}>
                      Category
                    </span>
                    <strong>{cat.name}</strong>
                  </Link>
                ))}

                {matchedProducts.map((prod) => {
                  const disc = Number(prod.discount || 0);
                  const finalPrice = Math.round(prod.price - (prod.price * disc) / 100);
                  return (
                    <Link
                      key={`prod-${prod.id}`}
                      href={`/product/${prod.id}`}
                      className="suggestion-item"
                      onClick={() => setShowDropdown(false)}
                    >
                      <img
                        src={prod.imageUrl || '/logo.png'}
                        alt={prod.name}
                        className="suggestion-thumb"
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{prod.name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {prod.categoryName || 'Grocery'}
                        </div>
                      </div>
                      <div style={{ fontWeight: 800, color: 'var(--green-dark)' }}>৳{finalPrice}</div>
                    </Link>
                  );
                })}

                {matchedCategories.length === 0 && matchedProducts.length === 0 && (
                  <div style={{ padding: 14, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    No matching products found for "{query}".
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}