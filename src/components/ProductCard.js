'use client';

import React from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';

export default function ProductCard({ product, categoryDiscount = 0 }) {
  const { addToCart } = useCart();

  const productDiscount = Number(product.discount || 0);
  const effectiveDiscount = productDiscount > 0 ? productDiscount : Number(categoryDiscount || 0);
  const originalPrice = Number(product.price || 0);
  const discountedPrice = Math.round(originalPrice - (originalPrice * effectiveDiscount) / 100);
  const outOfStock = Number(product.stock ?? 0) <= 0;

  return (
    <div className="product-card">
      {effectiveDiscount > 0 && (
        <span className="discount-tag">{effectiveDiscount}% OFF</span>
      )}

      <Link href={`/product/${product.id}`}>
        <div className="product-img-wrap">
          <img
            src={product.imageUrl || '/logo.png'}
            alt={product.name}
            className="product-img"
            loading="lazy"
          />
        </div>
      </Link>

      <div className="product-body">
        <Link href={`/product/${product.id}`}>
          <h3 className="product-name">{product.name}</h3>
        </Link>

        <div className="price-row">
          <span className="price-final">৳{discountedPrice}</span>
          {effectiveDiscount > 0 && (
            <span className="price-old">৳{originalPrice}</span>
          )}
        </div>

        <button
          type="button"
          className="add-cart-btn"
          disabled={outOfStock}
          onClick={(e) =>
            addToCart({ ...product, effectiveDiscount }, 1, e)
          }
        >
          {outOfStock ? 'Out of Stock' : '+ Add to Cart'}
        </button>
      </div>
    </div>
  );
}