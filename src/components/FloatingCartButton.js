'use client';

import React from 'react';
import { useCart } from '@/context/CartContext';

export default function FloatingCartButton() {
const { totalCount, productSubtotal, setIsDrawerOpen } = useCart();

return (
<button
  type="button"
  data-cart-target="true"
  onClick={() => setIsDrawerOpen(true)}
  aria-label="Open cart"
  style={{
    position: 'fixed',
    right: '16px',
    bottom: '18px',
    zIndex: 900,
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: '#14532D',
    color: '#ffffff',
    border: '2px solid #65A30D',
    borderRadius: '999px',
    padding: '10px 16px',
    fontWeight: 700,
    fontSize: '0.92rem',
    boxShadow: '0 8px 24px rgba(20, 83, 45, 0.35)',
    cursor: 'pointer',
  }}
>
  <span>Cart</span>
  <span
    style={{
      background: '#65A30D',
      color: '#ffffff',
      borderRadius: '999px',
      padding: '2px 8px',
      fontSize: '0.8rem',
      fontWeight: 800,
    }}
  >
    {totalCount}
  </span>
  <span>৳{productSubtotal}</span>
</button>
);
}