'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);

const CART_STORAGE_KEY = 'shohoz_mart_cart_v1';
const ORDERS_STORAGE_KEY = 'shohoz_mart_orders_v1';

export function evaluateCoupon(coupon, productSubtotal) {
if (!coupon) {
return {
  valid: false,
  eligible: false,
  discountAmount: 0,
  freeDelivery: false,
  reason: '',
};
}

const subtotal = Number(productSubtotal || 0);
const minOrder = Number(coupon.minOrderAmount || 0);
const eligible = subtotal >= minOrder;

if (!eligible) {
return {
  valid: false,
  eligible: false,
  discountAmount: 0,
  freeDelivery: false,
  reason: `Minimum order ৳${minOrder} required on products`,
};
}

if (coupon.type === 'free_delivery') {
return {
  valid: true,
  eligible: true,
  discountAmount: 0,
  freeDelivery: true,
  reason: '',
};
}

if (coupon.type === 'percent') {
const pct = Math.max(0, Math.min(100, Number(coupon.value || 0)));
const rawDiscount = Math.round((subtotal * pct) / 100);
return {
  valid: true,
  eligible: true,
  discountAmount: Math.min(subtotal, rawDiscount),
  freeDelivery: false,
  reason: '',
};
}

const tkVal = Math.max(0, Number(coupon.value || 0));
return {
valid: true,
eligible: true,
discountAmount: Math.min(subtotal, tkVal),
freeDelivery: false,
reason: '',
};
}

export function resolveActualUnitPrice(product) {
const baseRaw =
product?.price ??
product?.sellingPrice ??
product?.salePrice ??
product?.regularPrice ??
0;
const basePrice = Number(baseRaw);
const safeBase = Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0;

const discountRaw =
product?.effectiveDiscount ??
product?.discountPercent ??
product?.discount ??
0;
const discountPct = Number(discountRaw);

if (Number.isFinite(discountPct) && discountPct > 0 && discountPct < 100) {
return Math.max(0, Math.round(safeBase - (safeBase * discountPct) / 100));
}

return Math.round(safeBase);
}

function launchSlowRedDot(event) {
if (typeof window === 'undefined' || typeof document === 'undefined') return;

const targetEl =
document.querySelector('[data-cart-target="true"]') ||
document.querySelector('[aria-label="Open cart"]');
if (!targetEl) return;

const targetRect = targetEl.getBoundingClientRect();
const endX = targetRect.left + targetRect.width / 2;
const endY = targetRect.top + targetRect.height / 2;

let startX = window.innerWidth * 0.5;
let startY = window.innerHeight * 0.7;

if (event?.currentTarget && typeof event.currentTarget.getBoundingClientRect === 'function') {
const srcRect = event.currentTarget.getBoundingClientRect();
startX = srcRect.left + srcRect.width / 2;
startY = srcRect.top + srcRect.height / 2;
} else if (typeof event?.clientX === 'number' && typeof event?.clientY === 'number') {
startX = event.clientX;
startY = event.clientY;
}

const dot = document.createElement('span');
dot.style.position = 'fixed';
dot.style.left = `${startX - 7}px`;
dot.style.top = `${startY - 7}px`;
dot.style.width = '14px';
dot.style.height = '14px';
dot.style.borderRadius = '9999px';
dot.style.backgroundColor = '#ef4444';
dot.style.boxShadow = '0 0 12px rgba(239, 68, 68, 0.85)';
dot.style.zIndex = '9999';
dot.style.pointerEvents = 'none';
dot.style.transform = 'translate3d(0, 0, 0) scale(1)';
dot.style.opacity = '1';
dot.style.transition = 'transform 1.15s cubic-bezier(0.22, 1, 0.36, 1), opacity 1.15s ease-in';

document.body.appendChild(dot);

requestAnimationFrame(() => {
requestAnimationFrame(() => {
  const dx = endX - startX;
  const dy = endY - startY;
  dot.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.55)`;
  dot.style.opacity = '0.35';
});
});

window.setTimeout(() => {
if (dot.parentNode) {
  dot.parentNode.removeChild(dot);
}
}, 1220);
}

export function CartProvider({ children }) {
const [items, setItems] = useState([]);
const [hydrated, setHydrated] = useState(false);
const [isDrawerOpen, setIsDrawerOpen] = useState(false);
const [district, setDistrict] = useState('Mymensingh');
const [selectedAreaId, setSelectedAreaId] = useState('');
const [appliedCoupon, setAppliedCoupon] = useState(null);
const [orderHistory, setOrderHistory] = useState([]);

useEffect(() => {
try {
  const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);
  if (savedCart) {
    const parsed = JSON.parse(savedCart);
    if (Array.isArray(parsed)) setItems(parsed);
  }
} catch {
  // ignore storage errors
}

try {
  const savedOrders = window.localStorage.getItem(ORDERS_STORAGE_KEY);
  if (savedOrders) {
    const parsedOrders = JSON.parse(savedOrders);
    if (Array.isArray(parsedOrders)) setOrderHistory(parsedOrders);
  }
} catch {
  // ignore storage errors
}

setHydrated(true);
}, []);

useEffect(() => {
if (!hydrated) return;
try {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
} catch {
  // ignore storage errors
}
}, [items, hydrated]);

useEffect(() => {
if (!hydrated) return;
try {
  window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orderHistory));
} catch {
  // ignore storage errors
}
}, [orderHistory, hydrated]);

function addItem(product, qty = 1, event = null) {
const addQty = Math.max(1, Number(qty || 1));
const unitPrice = resolveActualUnitPrice(product);
const id = String(product?.id ?? product?._id ?? product?.name);

if (event) {
  launchSlowRedDot(event);
}

setItems((prev) => {
  const idx = prev.findIndex((x) => String(x.id) === id);
  if (idx >= 0) {
    const next = [...prev];
    next[idx] = {
      ...next[idx],
      price: unitPrice,
      qty: Number(next[idx].qty || 0) + addQty,
    };
    return next;
  }
  return [
    ...prev,
    {
      id,
      name: product?.name || 'Grocery Item',
      price: unitPrice,
      image: product?.image || product?.imageUrl || '/logo.png',
      unit: product?.unit || '',
      qty: addQty,
    },
  ];
});
}

function addToCart(product, qty = 1, event = null) {
addItem(product, qty, event);
}

function increaseQty(id) {
setItems((prev) =>
  prev.map((item) =>
    String(item.id) === String(id)
      ? { ...item, qty: Number(item.qty || 0) + 1 }
      : item
  )
);
}

function decreaseQty(id) {
setItems((prev) =>
  prev
    .map((item) =>
      String(item.id) === String(id)
        ? { ...item, qty: Number(item.qty || 0) - 1 }
        : item
    )
    .filter((item) => item.qty > 0)
);
}

function removeItem(id) {
setItems((prev) => prev.filter((item) => String(item.id) !== String(id)));
}

function clearCart() {
setItems([]);
setAppliedCoupon(null);
}

function recordOrder(orderRecord) {
const entry = {
  ...orderRecord,
  savedAt: orderRecord.savedAt || new Date().toISOString(),
};
setOrderHistory((prev) => {
  const filtered = prev.filter((o) => String(o.id) !== String(entry.id));
  return [entry, ...filtered];
});
}

const totalCount = useMemo(
() => items.reduce((sum, item) => sum + Number(item.qty || 0), 0),
[items]
);

const productSubtotal = useMemo(
() =>
  items.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
    0
  ),
[items]
);

useEffect(() => {
if (!appliedCoupon) return;
const check = evaluateCoupon(appliedCoupon, productSubtotal);
if (!check.eligible) {
  setAppliedCoupon(null);
}
}, [appliedCoupon, productSubtotal]);

const value = {
items,
hydrated,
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
orderHistory,
recordOrder,
addToCart,
addItem,
increaseQty,
decreaseQty,
removeItem,
clearCart,
};

return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
const ctx = useContext(CartContext);
if (!ctx) throw new Error('useCart must be used within CartProvider');
return ctx;
}