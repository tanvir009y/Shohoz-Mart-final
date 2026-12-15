'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { evaluateCoupon, useCart } from '@/context/CartContext';

async function safeFetchJson(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    const text = await res.text();
    if (!text || !text.trim()) return { success: false, data: [] };
    return JSON.parse(text);
  } catch {
    return { success: false, data: [] };
  }
}

const DISTRICTS = [
  'Mymensingh',
  'Dhaka',
  'Gazipur',
  'Jamalpur',
  'Netrokona',
  'Sherpur',
  'Tangail',
  'Kishoreganj',
];

export default function CartDrawer() {
  const {
    items,
    totalCount,
    productSubtotal,
    isDrawerOpen,
    setIsDrawerOpen,
    district,
    setDistrict,
    selectedAreaId,
    setSelectedAreaId,
    appliedCoupon,
    setAppliedCoupon,
    recordOrder,
    increaseQty,
    decreaseQty,
    removeItem,
    clearCart,
  } = useCart();

  const [areas, setAreas] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [couponInput, setCouponInput] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [roadDetails, setRoadDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);

  useEffect(() => {
    if (!isDrawerOpen) return;
    Promise.all([safeFetchJson('/api/areas'), safeFetchJson('/api/coupons')]).then(
      ([aRes, cRes]) => {
        if (aRes?.success && Array.isArray(aRes.data)) setAreas(aRes.data);
        if (cRes?.success && Array.isArray(cRes.data)) setCoupons(cRes.data);
      }
    );
  }, [isDrawerOpen]);

  const availableDistricts = useMemo(() => {
    const set = new Set(DISTRICTS);
    for (const a of areas) {
      const d = String(a?.district || '').trim();
      if (d) set.add(d);
    }
    return Array.from(set);
  }, [areas]);

  useEffect(() => {
    if (!district && availableDistricts.length > 0) {
      setDistrict(availableDistricts[0]);
    }
  }, [district, availableDistricts, setDistrict]);

  // Filter areas matching selected district (case-insensitive, trimmed)
  const filteredAreas = useMemo(() => {
    const target = String(district || '').trim().toLowerCase();
    const hasDistrictTag = areas.some((a) => a?.district && String(a.district).trim());
    if (!hasDistrictTag || !target) return areas;
    const matched = areas.filter(
      (a) =>
        !a?.district ||
        String(a.district).trim().toLowerCase() === target
    );
    return matched.length > 0 ? matched : areas;
  }, [areas, district]);

  const selectedArea = useMemo(
    () => areas.find((a) => String(a.id) === String(selectedAreaId)) || null,
    [areas, selectedAreaId]
  );

  // Free delivery coupons shown automatically in checkout
  const freeDeliveryCoupons = useMemo(
    () =>
      coupons.filter(
        (c) => c.active !== false && String(c.type) === 'free_delivery'
      ),
    [coupons]
  );

  const couponEval = useMemo(
    () => evaluateCoupon(appliedCoupon, productSubtotal),
    [appliedCoupon, productSubtotal]
  );

  const baseDeliveryCharge = selectedArea ? Number(selectedArea.charge ?? selectedArea.deliveryCharge ?? 0) : 0;
  const finalDeliveryCharge =
    !selectedArea || couponEval.freeDelivery ? 0 : Math.max(0, baseDeliveryCharge);

  const finalTotal = Math.max(
    0,
    productSubtotal - (couponEval.valid ? couponEval.discountAmount : 0) + finalDeliveryCharge
  );

  function handleApplyCouponByCode(codeRaw) {
    const code = String(codeRaw || '').trim().toUpperCase();
    setCouponMessage('');
    if (!code) {
      setCouponMessage('Enter a coupon code.');
      return;
    }

    const found = coupons.find(
      (c) => c.active !== false && String(c.code || '').toUpperCase() === code
    );
    if (!found) {
      setCouponMessage(`Coupon "${code}" not found.`);
      return;
    }

    const check = evaluateCoupon(found, productSubtotal);
    if (!check.eligible) {
      setCouponMessage(check.reason || 'Minimum order amount not met.');
      return;
    }

    setAppliedCoupon(found);
    setCouponInput(found.code);
    setCouponMessage(
      found.type === 'free_delivery'
        ? `Free delivery applied (${found.code})`
        : `Coupon ${found.code} applied (saved ৳${check.discountAmount})`
    );
  }

  async function handleCheckout(e) {
    e.preventDefault();
    setCheckoutError('');

    if (items.length === 0) {
      setCheckoutError('Your cart is empty.');
      return;
    }
    if (!selectedAreaId || !selectedArea) {
      setCheckoutError('Please select a delivery area.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !roadDetails.trim()) {
      setCheckoutError('Please fill in your name, phone number, and road/address details.');
      return;
    }

    setSubmitting(true);
    try {
      const areaLabel = selectedArea.name || selectedArea.title || 'Selected Area';
      const fullAddress = `${roadDetails.trim()}, ${areaLabel}, ${district}`;
      const discountVal = couponEval.valid ? Number(couponEval.discountAmount || 0) : 0;

      const orderPayload = {
        customer: {
          name: customerName.trim(),
          phone: customerPhone.trim(),
          address: fullAddress,
          area: areaLabel,
          district,
          roadDetails: roadDetails.trim(),
        },
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        district,
        areaId: selectedArea.id,
        areaName: areaLabel,
        area: areaLabel,
        roadDetails: roadDetails.trim(),
        address: fullAddress,
        items: items.map((it) => ({
          id: it.id,
          name: it.name,
          price: Number(it.price || 0),
          discount: 0,
          qty: Number(it.qty || 1),
          unit: it.unit || '',
          image: it.image || '/logo.png',
        })),
        subtotal: productSubtotal,
        productSubtotal,
        couponCode: couponEval.valid && appliedCoupon ? appliedCoupon.code : null,
        couponDiscount: discountVal,
        extraDiscount: discountVal,
        freeDeliveryApplied: Boolean(couponEval.freeDelivery),
        deliveryCharge: Number(finalDeliveryCharge || 0),
        total: Number(finalTotal || 0),
        grandTotal: Number(finalTotal || 0),
        paymentMethod: 'COD',
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });
      const text = await res.text();
      const data = text && text.trim() ? JSON.parse(text) : {};

      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || 'Failed to place order');
      }

      const savedOrder = {
        ...orderPayload,
        id: data?.data?.id || data?.id || `ORD-${Date.now()}`,
      };

      recordOrder(savedOrder);
      setPlacedOrder(savedOrder);
      clearCart();
      setRoadDetails('');
    } catch (err) {
      setCheckoutError(err.message || 'Checkout failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!isDrawerOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999,
        display: 'flex',
        justifyContent: 'flex-end',
        background: 'rgba(15, 23, 42, 0.45)',
      }}
      onClick={() => setIsDrawerOpen(false)}
    >
      <aside
        style={{
          width: '100%',
          maxWidth: '460px',
          height: '100%',
          background: '#ffffff',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
          boxShadow: '-8px 0 28px rgba(0,0,0,0.18)',
          padding: '16px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #e5e7eb',
            paddingBottom: '12px',
            marginBottom: '14px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#14532D' }}>
              Your Cart ({totalCount})
            </h2>
            <Link
              href="/orders"
              onClick={() => setIsDrawerOpen(false)}
              style={{ fontSize: '0.82rem', color: '#15803D', fontWeight: 600 }}
            >
              View Order History →
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            style={{
              border: '1px solid #d1d5db',
              background: '#f9fafb',
              borderRadius: '8px',
              padding: '6px 10px',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            ✕ Close
          </button>
        </div>

        {placedOrder && (
          <div
            style={{
              background: '#ecfdf5',
              border: '1px solid #16a34a',
              color: '#14532D',
              padding: '12px',
              borderRadius: '10px',
              marginBottom: '14px',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: '4px' }}>
              Order Placed! #{placedOrder.id}
            </div>
            <div style={{ fontSize: '0.85rem' }}>
              Total: <strong>৳{placedOrder.total}</strong> • Saved to your Order History.
            </div>
            <div style={{ marginTop: '8px' }}>
              <Link
                href="/orders"
                onClick={() => setIsDrawerOpen(false)}
                style={{
                  display: 'inline-block',
                  background: '#14532D',
                  color: '#fff',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  textDecoration: 'none',
                  fontWeight: 600,
                }}
              >
                Open Order History
              </Link>
            </div>
          </div>
        )}

        {/* Cart Items with +, -, and Delete */}
        {items.length === 0 ? (
          <div style={{ padding: '24px 8px', textAlign: 'center', color: '#6b7280' }}>
            Your cart is empty. Add groceries to start checkout.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
            {items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '10px',
                  padding: '8px 10px',
                  background: '#fafafa',
                }}
              >
                <img
                  src={item.image || item.imageUrl || '/logo.png'}
                  alt={item.name || 'Product'}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/logo.png';
                  }}
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '8px',
                    objectFit: 'cover',
                    border: '1px solid #e5e7eb',
                    background: '#ffffff',
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.9rem',
                      color: '#111827',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {item.name}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#15803D', fontWeight: 600 }}>
                    ৳{item.price} × {item.qty} = ৳{Number(item.price) * Number(item.qty)}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => decreaseQty(item.id)}
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '6px',
                      border: '1px solid #d1d5db',
                      background: '#fff',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    −
                  </button>
                  <span style={{ minWidth: '20px', textAlign: 'center', fontWeight: 700 }}>
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => increaseQty(item.id)}
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '6px',
                      border: '1px solid #14532D',
                      background: '#14532D',
                      color: '#fff',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    aria-label="Delete item"
                    onClick={() => removeItem(item.id)}
                    style={{
                      marginLeft: '2px',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid #fca5a5',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Checkout Form */}
        {items.length > 0 && (
          <form onSubmit={handleCheckout} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                borderTop: '1px solid #e5e7eb',
                paddingTop: '12px',
                fontWeight: 700,
                color: '#14532D',
                fontSize: '0.95rem',
              }}
            >
              Delivery & Checkout
            </div>

            {/* District (Default: Mymensingh) */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                District
              </label>
              <select
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setSelectedAreaId('');
                }}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  background: '#fff',
                }}
              >
                {availableDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Area Selection - Delivery charge intentionally hidden in area list */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Select Area
              </label>
              <select
                value={selectedAreaId}
                onChange={(e) => setSelectedAreaId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  background: '#fff',
                }}
              >
                <option value="">-- Choose Area --</option>
                {filteredAreas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name || area.title || 'Area'}
                  </option>
                ))}
              </select>
            </div>

            {/* Customer Details */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Your Name
              </label>
              <input
                type="text"
                required
                placeholder="Enter your full name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Phone Number
              </label>
              <input
                type="tel"
                required
                placeholder="01XXXXXXXXX"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Road / House / Address Details
              </label>
              <textarea
                rows={2}
                required
                placeholder="House no, road no, landmark..."
                value={roadDetails}
                onChange={(e) => setRoadDetails(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                }}
              />
            </div>

            {/* Automatic Free Delivery Coupons */}
            {freeDeliveryCoupons.length > 0 && (
              <div
                style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '10px',
                  padding: '10px',
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#14532D', marginBottom: '6px' }}>
                  Available Free Delivery Coupons
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {freeDeliveryCoupons.map((fc) => {
                    const check = evaluateCoupon(fc, productSubtotal);
                    const isApplied = appliedCoupon?.code === fc.code;
                    return (
                      <div
                        key={fc.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          background: '#ffffff',
                          border: '1px solid #dcfce7',
                          borderRadius: '8px',
                          padding: '7px 9px',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#14532D' }}>
                            {fc.code} — Free Delivery
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#4b5563' }}>
                            Min Order: ৳{Number(fc.minOrderAmount || 0)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!check.eligible}
                          onClick={() => handleApplyCouponByCode(fc.code)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: '7px',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: check.eligible ? 'pointer' : 'not-allowed',
                            background: !check.eligible
                              ? '#e5e7eb'
                              : isApplied
                              ? '#65A30D'
                              : '#14532D',
                            color: !check.eligible ? '#9ca3af' : '#ffffff',
                          }}
                        >
                          {isApplied ? 'Applied' : 'Apply'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Manual Coupon Code Field */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Coupon Code
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  placeholder="Enter coupon code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #d1d5db',
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleApplyCouponByCode(couponInput)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#14532D',
                    color: '#fff',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Apply
                </button>
                {appliedCoupon && (
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponMessage('Coupon removed.');
                    }}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #d1d5db',
                      background: '#f9fafb',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
              {couponMessage && (
                <div style={{ fontSize: '0.78rem', color: '#15803D', marginTop: '4px', fontWeight: 600 }}>
                  {couponMessage}
                </div>
              )}
            </div>

            {/* Totals Breakdown */}
            <div
              style={{
                background: '#f9fafb',
                border: '1px solid #e5e7eb',
                borderRadius: '10px',
                padding: '10px',
                fontSize: '0.86rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Products Subtotal</span>
                <strong>৳{productSubtotal}</strong>
              </div>
              {couponEval.valid && couponEval.discountAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#15803D' }}>
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <strong>−৳{couponEval.discountAmount}</strong>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Delivery Charge</span>
                <strong>
                  {!selectedArea
                    ? 'Select area'
                    : couponEval.freeDelivery
                    ? 'FREE (৳0)'
                    : `৳${finalDeliveryCharge}`}
                </strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderTop: '1px solid #e5e7eb',
                  paddingTop: '6px',
                  marginTop: '4px',
                  fontSize: '1rem',
                  fontWeight: 700,
                  color: '#14532D',
                }}
              >
                <span>Grand Total</span>
                <span>৳{finalTotal}</span>
              </div>
            </div>

            {checkoutError && (
              <div style={{ color: '#b91c1c', fontSize: '0.82rem', fontWeight: 600 }}>
                {checkoutError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{
                width: '100%',
                padding: '11px',
                borderRadius: '10px',
                border: 'none',
                background: submitting ? '#6b7280' : '#14532D',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: submitting ? 'not-allowed' : 'pointer',
              }}
            >
              {submitting ? 'Placing Order...' : `Checkout • ৳${finalTotal}`}
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}