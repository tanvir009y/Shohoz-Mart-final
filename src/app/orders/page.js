'use client';

import React from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';

export default function OrderHistoryPage() {
  const { orderHistory, setIsDrawerOpen } = useCart();

  return (
    <main className="container" style={{ paddingTop: '16px', paddingBottom: '80px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          marginBottom: '16px',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.3rem', color: '#14532D' }}>Order History</h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#6b7280' }}>
            Saved locally on your device
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Link
            href="/"
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #d1d5db',
              background: '#fff',
              color: '#111827',
              textDecoration: 'none',
              fontSize: '0.84rem',
              fontWeight: 600,
            }}
          >
            ← Store
          </Link>
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: 'none',
              background: '#14532D',
              color: '#fff',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Open Cart
          </button>
        </div>
      </div>

      {orderHistory.length === 0 ? (
        <div
          style={{
            border: '1px solid #e5e7eb',
            borderRadius: '12px',
            padding: '24px',
            textAlign: 'center',
            background: '#fff',
            color: '#6b7280',
          }}
        >
          No orders in your local order history yet.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {orderHistory.map((ord) => (
            <div
              key={ord.id}
              style={{
                border: '1px solid #e5e7eb',
                borderRadius: '12px',
                padding: '14px',
                background: '#ffffff',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                  marginBottom: '8px',
                }}
              >
                <div>
                  <strong style={{ color: '#14532D' }}>Order #{ord.id}</strong>
                  <span style={{ marginLeft: '10px', fontSize: '0.8rem', color: '#6b7280' }}>
                    {ord.createdAt ? new Date(ord.createdAt).toLocaleString() : ''}
                  </span>
                </div>
                <span
                  style={{
                    background: '#dcfce7',
                    color: '#14532D',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    textTransform: 'capitalize',
                  }}
                >
                  {ord.status || 'placed'}
                </span>
              </div>

              <div style={{ fontSize: '0.85rem', color: '#374151', marginBottom: '8px' }}>
                <strong>{ord.customerName}</strong> ({ord.customerPhone}) — {ord.areaName},{' '}
                {ord.district}
                {ord.roadDetails ? ` • ${ord.roadDetails}` : ''}
              </div>

              {Array.isArray(ord.items) && ord.items.length > 0 && (
                <div
                  style={{
                    borderTop: '1px dashed #e5e7eb',
                    paddingTop: '8px',
                    marginBottom: '8px',
                    fontSize: '0.84rem',
                  }}
                >
                  {ord.items.map((it, idx) => (
                    <div key={`${ord.id}-${idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        {it.name} × {it.qty}
                      </span>
                      <span>৳{Number(it.price || 0) * Number(it.qty || 1)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderTop: '1px solid #f3f4f6',
                  paddingTop: '8px',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  color: '#14532D',
                }}
              >
                <span>
                  {ord.couponCode ? `Coupon: ${ord.couponCode}` : 'Standard Order'}
                </span>
                <span>Total: ৳{ord.total}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}