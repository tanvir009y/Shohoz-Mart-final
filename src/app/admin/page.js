'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import MoneyReceiptModal from '@/components/MoneyReceiptModal';

async function safeFetchJson(url, options = {}) {
  try {
    const res = await fetch(url, { cache: 'no-store', ...options });
    const text = await res.text();
    if (!text || !text.trim()) {
      return { success: res.ok, message: res.ok ? '' : 'Empty response', data: [] };
    }
    return JSON.parse(text);
  } catch (err) {
    return { success: false, message: err.message || 'Network error', data: [] };
  }
}

async function uploadPicFromDevice(file, folder = 'uploads') {
  if (!file) return { success: false, message: 'No picture selected.' };
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    const url = json?.url || json?.imageUrl || '';
    if (res.ok && json?.success !== false && url) {
      return { success: true, url };
    }
    return {
      success: false,
      message: json?.error || json?.message || `Upload failed (${res.status})`,
    };
  } catch (err) {
    return { success: false, message: err?.message || 'Network error during upload.' };
  }
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState('orders');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [banners, setBanners] = useState([]);
  const [areas, setAreas] = useState([]);
  const [coupons, setCoupons] = useState([]);

  const [salesDateFilter, setSalesDateFilter] = useState('');
  const [salesFromDate, setSalesFromDate] = useState('');
  const [salesToDate, setSalesToDate] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [uploadingKey, setUploadingKey] = useState('');

  // Quick category add inside Product Add form
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatPriority, setQuickCatPriority] = useState('999');

  // Add form states (Device pic upload only, no manual URL box)
  const [newProduct, setNewProduct] = useState({
    name: '',
    price: '',
    discount: '0',
    categoryId: '',
    priority: '999',
    stock: '',
    description: '',
    imageUrl: '',
  });

  const [newCategory, setNewCategory] = useState({
    name: '',
    discount: '0',
    priority: '999',
    imageUrl: '',
  });

  const [newBanner, setNewBanner] = useState({
    title: '',
    link: '/',
    priority: '999',
    imageUrl: '',
  });

  const [newArea, setNewArea] = useState({
    name: '',
    district: 'Dhaka',
    charge: '',
    priority: '999',
  });

  // Side-slidable edit drawer state
  const [slideEdit, setSlideEdit] = useState({
    open: false,
    type: null,
    data: null,
  });

  // Coupon form state
  const [couponForm, setCouponForm] = useState({
    code: '',
    type: 'percent',
    value: '',
    minOrderAmount: '',
  });

  // Order actions & Money Receipt modal state
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [addingItemOrderId, setAddingItemOrderId] = useState(null);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [extraItemQty, setExtraItemQty] = useState(1);

  // New Order Alarm state (Admin-only)
  const [alarmActive, setAlarmActive] = useState(false);
  const [newOrderIds, setNewOrderIds] = useState([]);
  const knownOrderIdsRef = useRef(new Set());
  const initializedOrdersRef = useRef(false);
  const audioCtxRef = useRef(null);
  const alarmIntervalRef = useRef(null);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem('shohoz_admin_authed_v1') === '1') {
        setIsAuthenticated(true);
      }
    } catch {
      // ignore storage errors
    } finally {
      setAuthChecked(true);
    }
  }, []);

  function playAlarmBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.14);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // ignore audio context errors before user interaction
    }
  }

  function stopAlarm() {
    setAlarmActive(false);
    setNewOrderIds([]);
    if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
  }

  useEffect(() => {
    if (alarmActive) {
      playAlarmBeep();
      alarmIntervalRef.current = setInterval(playAlarmBeep, 1800);
    } else if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
    return () => {
      if (alarmIntervalRef.current) {
        clearInterval(alarmIntervalRef.current);
        alarmIntervalRef.current = null;
      }
    };
  }, [alarmActive]);

  async function loadAllData() {
    const [oRes, pRes, cRes, bRes, aRes, cpRes] = await Promise.all([
      safeFetchJson('/api/orders'),
      safeFetchJson('/api/products'),
      safeFetchJson('/api/categories'),
      safeFetchJson('/api/banners'),
      safeFetchJson('/api/areas'),
      safeFetchJson('/api/coupons'),
    ]);

    if (oRes?.success && Array.isArray(oRes.data)) {
      const incoming = oRes.data;
      setOrders(incoming);

      if (!initializedOrdersRef.current) {
        incoming.forEach((o) => knownOrderIdsRef.current.add(String(o.id)));
        initializedOrdersRef.current = true;
      } else {
        const freshIds = [];
        for (const o of incoming) {
          const idStr = String(o.id);
          if (!knownOrderIdsRef.current.has(idStr)) {
            knownOrderIdsRef.current.add(idStr);
            freshIds.push(idStr);
          }
        }
        if (freshIds.length > 0) {
          setNewOrderIds((prev) => Array.from(new Set([...prev, ...freshIds])));
          setAlarmActive(true);
        }
      }
    }

    if (pRes?.success && Array.isArray(pRes.data)) {
      setProducts([...pRes.data].sort((a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999)));
    }
    if (cRes?.success && Array.isArray(cRes.data)) {
      setCategories([...cRes.data].sort((a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999)));
    }
    if (bRes?.success && Array.isArray(bRes.data)) {
      setBanners([...bRes.data].sort((a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999)));
    }
    if (aRes?.success && Array.isArray(aRes.data)) {
      setAreas([...aRes.data].sort((a, b) => Number(a.priority ?? 999) - Number(b.priority ?? 999)));
    }
    if (cpRes?.success && Array.isArray(cpRes.data)) {
      setCoupons(cpRes.data);
    }
  }

  useEffect(() => {
    loadAllData();
    const pollTimer = setInterval(loadAllData, 12000);
    return () => clearInterval(pollTimer);
  }, []);

  async function handleAdminLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await safeFetchJson('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: loginPassword }),
      });
      if (res?.success) {
        try {
          window.sessionStorage.setItem('shohoz_admin_authed_v1', '1');
        } catch {
          // ignore
        }
        setIsAuthenticated(true);
        setLoginPassword('');
      } else {
        setLoginError(res?.message || 'Incorrect password.');
      }
    } finally {
      setLoggingIn(false);
    }
  }

  function isDeliveredOrder(ord) {
    return String(ord?.status || '').toLowerCase() === 'delivered';
  }

  function getActiveOrders(list) {
    return (Array.isArray(list) ? list : []).filter((o) => !isDeliveredOrder(o));
  }

  function toLocalDateInputValue(rawDate) {
    if (!rawDate) return '';
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getOrderEventDate(ord) {
    return ord?.deliveredAt || ord?.updatedAt || ord?.createdAt || '';
  }

  function formatWhatsAppUrl(phoneRaw) {
    const digits = String(phoneRaw || '').replace(/\D/g, '');
    if (!digits) return 'https://wa.me/';
    if (digits.startsWith('880')) return `https://wa.me/${digits}`;
    if (digits.startsWith('01')) return `https://wa.me/88${digits}`;
    return `https://wa.me/${digits}`;
  }

  function extractOrderDetails(ord) {
    const cust = ord?.customer && typeof ord.customer === 'object' ? ord.customer : {};
    const name = cust.name || ord?.customerName || 'Customer';
    const phone = cust.phone || ord?.customerPhone || '';
    const area = ord?.areaName || ord?.area || cust.area || '';
    const district = ord?.district || cust.district || '';
    const road = ord?.roadDetails || cust.roadDetails || '';
    const address =
      cust.address ||
      ord?.address ||
      [road, area, district].filter(Boolean).join(', ') ||
      'â€”';
    const items = Array.isArray(ord?.items) ? ord.items : [];
    const subtotal =
      ord?.subtotal ??
      ord?.productSubtotal ??
      items.reduce(
        (s, it) =>
          s +
          Math.max(0, Number(it.price || 0) - Number(it.discount || 0)) *
            Math.max(1, Number(it.qty || 1)),
        0
      );
    const discount = Number(ord?.extraDiscount ?? ord?.couponDiscount ?? 0);
    const deliveryCharge = Number(ord?.deliveryCharge ?? 0);
    const grandTotal = Number(
      ord?.grandTotal ?? ord?.total ?? Math.max(0, subtotal - discount + deliveryCharge)
    );

    return {
      name,
      phone,
      area,
      district,
      address,
      items,
      subtotal,
      discount,
      deliveryCharge,
      grandTotal,
    };
  }

  async function handleOrderStatus(orderId, nextStatus) {
    setStatusMsg('');
    const res = await safeFetchJson(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res?.success) {
      setStatusMsg(`Order #${orderId} marked as ${nextStatus}.`);
      await loadAllData();
    } else {
      setStatusMsg(res?.error || res?.message || 'Failed to update order status.');
    }
  }

  async function handleAddProductToOrder(ord) {
    if (!selectedProductId) {
      setStatusMsg('Select a product to add.');
      return;
    }
    const prod = products.find((p) => String(p.id) === String(selectedProductId));
    if (!prod) {
      setStatusMsg('Selected product not found.');
      return;
    }

    const qtyToAdd = Math.max(1, Number(extraItemQty || 1));
    const currentItems = Array.isArray(ord.items) ? [...ord.items] : [];
    const existingIdx = currentItems.findIndex(
      (it) => String(it.id) === String(prod.id) || String(it.name) === String(prod.name)
    );

    if (existingIdx >= 0) {
      currentItems[existingIdx] = {
        ...currentItems[existingIdx],
        qty: Number(currentItems[existingIdx].qty || 1) + qtyToAdd,
      };
    } else {
      currentItems.push({
        id: prod.id,
        name: prod.name,
        price: Number(prod.price || 0),
        discount: Number(prod.discount || 0),
        qty: qtyToAdd,
        unit: prod.unit || '',
      });
    }

    const res = await safeFetchJson(`/api/orders/${encodeURIComponent(ord.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: currentItems }),
    });

    if (res?.success) {
      setStatusMsg(`Added ${prod.name} (Ã—${qtyToAdd}) to order #${ord.id}.`);
      setAddingItemOrderId(null);
      setSelectedProductId('');
      setExtraItemQty(1);
      await loadAllData();
    } else {
      setStatusMsg(res?.error || res?.message || 'Failed to add product to order.');
    }
  }

  async function handleDevicePicChange(e, key, folder, onUploaded) {
    const file = e?.target?.files?.[0];
    if (!file) return;
    setUploadingKey(key);
    setStatusMsg('');
    try {
      const result = await uploadPicFromDevice(file, folder);
      if (result.success && result.url) {
        onUploaded(result.url, file.name);
        setStatusMsg(`Uploaded "${file.name}" from device.`);
      } else {
        setStatusMsg(result.message || 'Failed to upload picture from device.');
      }
    } finally {
      setUploadingKey('');
      e.target.value = '';
    }
  }

  async function handleQuickCategoryCreate(e) {
    e.preventDefault();
    if (!quickCatName.trim()) return;
    setStatusMsg('');
    const res = await safeFetchJson('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: quickCatName.trim(),
        discount: 0,
        priority: Number(quickCatPriority || 999),
        imageUrl: '',
      }),
    });
    if (res?.success) {
      const createdId = res?.data?.id || res?.id || '';
      setQuickCatName('');
      setQuickCatPriority('999');
      setShowQuickCat(false);
      await loadAllData();
      if (createdId) {
        setNewProduct((prev) => ({ ...prev, categoryId: createdId }));
      }
      setStatusMsg('Category added and selected.');
    } else {
      setStatusMsg(res?.error || res?.message || 'Failed to add category.');
    }
  }

  async function handleCreateItem(type, payload, resetFn) {
    setStatusMsg('');
    const endpointMap = {
      product: '/api/products',
      category: '/api/categories',
      banner: '/api/banners',
      area: '/api/areas',
    };
    const res = await safeFetchJson(endpointMap[type], {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res?.success) {
      setStatusMsg(`Added new ${type} successfully.`);
      if (resetFn) resetFn();
      await loadAllData();
    } else {
      setStatusMsg(res?.error || res?.message || `Failed to add ${type}.`);
    }
  }

  async function handleDeleteItem(type, id, label = '') {
    if (!id) return;
    setStatusMsg('');
    const endpointMap = {
      product: `/api/products/${encodeURIComponent(id)}`,
      category: `/api/categories/${encodeURIComponent(id)}`,
      banner: `/api/banners/${encodeURIComponent(id)}`,
      area: `/api/areas/${encodeURIComponent(id)}`,
    };
    const res = await safeFetchJson(endpointMap[type], {
      method: 'DELETE',
    });

    if (res?.success) {
      setStatusMsg(`Deleted ${type}${label ? ` "${label}"` : ''}.`);
      await loadAllData();
    } else {
      setStatusMsg(res?.error || res?.message || `Failed to delete ${type}.`);
    }
  }

  async function handleCreateCoupon(e) {
    e.preventDefault();
    setStatusMsg('');
    const payload = {
      code: couponForm.code.trim().toUpperCase(),
      type: couponForm.type,
      value: couponForm.type === 'free_delivery' ? 0 : Number(couponForm.value || 0),
      minOrderAmount: Number(couponForm.minOrderAmount || 0),
    };

    const res = await safeFetchJson('/api/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res?.success) {
      setCouponForm({ code: '', type: 'percent', value: '', minOrderAmount: '' });
      setStatusMsg(`Coupon ${payload.code} created.`);
      await loadAllData();
    } else {
      setStatusMsg(res?.message || 'Could not create coupon.');
    }
  }

  async function handleDeleteCoupon(id) {
    setStatusMsg('');
    const res = await safeFetchJson(`/api/coupons?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res?.success) {
      setStatusMsg('Coupon deleted.');
      await loadAllData();
    } else {
      setStatusMsg(res?.message || 'Could not delete coupon.');
    }
  }

  function openSlideEditor(type, item) {
    setSlideEdit({
      open: true,
      type,
      data: {
        ...item,
        priority: Number(item?.priority ?? 999),
        discount: Number(item?.discount ?? 0),
        stock: Number(item?.stock ?? item?.quantity ?? 0),
        quantity: Number(item?.stock ?? item?.quantity ?? 0),
        description: item?.description ?? item?.details ?? '',
        imageUrl: item?.imageUrl || '',
      },
    });
  }

  function closeSlideEditor() {
    setSlideEdit({ open: false, type: null, data: null });
  }

  async function handleSaveSlideEdit(e) {
    e.preventDefault();
    const { type, data } = slideEdit;
    if (!type || !data?.id) return;

    const endpointMap = {
      product: `/api/products/${data.id}`,
      category: `/api/categories/${data.id}`,
      banner: `/api/banners/${data.id}`,
      area: `/api/areas/${data.id}`,
    };

    const payload = {
      ...data,
      priority: Number(data.priority ?? 999),
      imageUrl: String(data.imageUrl || '').trim(),
      ...(type === 'product'
        ? {
            discount: Number(data.discount ?? 0),
            stock: Number(data.stock ?? data.quantity ?? 0),
            quantity: Number(data.stock ?? data.quantity ?? 0),
            description: data.description || '',
            details: data.description || '',
          }
        : {}),
      ...(type === 'category'
        ? {
            discount: Number(data.discount ?? 0),
          }
        : {}),
    };

    const res = await safeFetchJson(endpointMap[type], {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res?.success) {
      setStatusMsg(`Updated ${type} "${data.name || data.title || data.id}".`);
      closeSlideEditor();
      await loadAllData();
    } else {
      setStatusMsg(res?.message || `Failed to update ${type}.`);
    }
  }

  if (!authChecked) {
    return (
      <main className="container shohoz-force-wrap" style={{ paddingTop: '48px', paddingBottom: '60px', maxWidth: '420px' }}>
        <div style={{ background: '#fff', border: '1px solid #d1d5db', borderRadius: '12px', padding: '24px', textAlign: 'center', color: '#374151' }}>
          Checking admin access...
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="container shohoz-force-wrap" style={{ paddingTop: '48px', paddingBottom: '60px', maxWidth: '420px' }}>
        <form
          onSubmit={handleAdminLogin}
          style={{
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: '14px',
            padding: '22px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.06)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '1.25rem', color: '#14532D' }}>
              Shohoz Mart Admin Login
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#6b7280' }}>
              Enter admin password to access dashboard.
            </p>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#111827', marginBottom: '6px' }}>
              Password
            </label>
            <input
              type="password"
              required
              autoFocus
              placeholder="Enter admin password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: '9px',
                border: '1px solid #cbd5e1',
                fontSize: '0.9rem',
              }}
            />
          </div>

          {loginError && (
            <div
              style={{
                background: '#fef2f2',
                border: '1px solid #fca5a5',
                color: '#b91c1c',
                padding: '8px 12px',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={loggingIn}
            style={{
              padding: '10px 14px',
              borderRadius: '9px',
              border: 'none',
              background: '#14532D',
              color: '#ffffff',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: loggingIn ? 'not-allowed' : 'pointer',
            }}
          >
            {loggingIn ? 'Verifying...' : 'Unlock Admin Panel'}
          </button>

          <Link
            href="/"
            style={{
              textAlign: 'center',
              fontSize: '0.82rem',
              color: '#14532D',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            &larr; Back to Storefront
          </Link>
        </form>
      </main>
    );
  }

  return (
    <main className="container shohoz-force-wrap" style={{ paddingTop: '16px', paddingBottom: '60px' }}>
      {alarmActive && (
        <div
          role="alert"
          style={{
            background: '#dc2626',
            color: '#ffffff',
            padding: '12px 16px',
            borderRadius: '12px',
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            boxShadow: '0 6px 20px rgba(220, 38, 38, 0.35)',
          }}
        >
          <div>
            <strong>ðŸš¨ NEW ORDER ALARM!</strong> {newOrderIds.length} new order(s) arrived.
          </div>

          <button
            type="button"
            onClick={stopAlarm}
            style={{
              background: '#ffffff',
              color: '#dc2626',
              border: 'none',
              borderRadius: '8px',
              padding: '7px 14px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Stop Alarm
          </button>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '14px',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '1.35rem', color: '#14532D' }}>
          Shohoz Mart Admin Panel
        </h1>
        <Link
          href="/"
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            border: '1px solid #d1d5db',
            background: '#fff',
            color: '#14532D',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '0.84rem',
          }}
        >
          View Storefront &rarr;
        </Link>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
        {[
          { key: 'orders', label: `Orders (${getActiveOrders(orders).length})` },
          { key: 'products', label: `Products (${products.length})` },
          { key: 'categories', label: `Categories (${categories.length})` },
          { key: 'banners', label: `Banners (${banners.length})` },
          { key: 'areas', label: `Areas (${areas.length})` },
          { key: 'coupons', label: `Coupon (${coupons.length})` },
          { key: 'sales', label: `Sales (${orders.filter((o) => String(o.status || '').toLowerCase() === 'delivered').length})` },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              style={{
                padding: '8px 14px',
                borderRadius: '9px',
                border: isActive ? '1px solid #14532D' : '1px solid #d1d5db',
                background: isActive ? '#14532D' : '#ffffff',
                color: isActive ? '#ffffff' : '#1f2937',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div
          style={{
            background: '#f0fdf4',
            border: '1px solid #86efac',
            color: '#14532D',
            padding: '10px 14px',
            borderRadius: '10px',
            marginBottom: '14px',
            fontWeight: 600,
            fontSize: '0.86rem',
          }}
        >
          {statusMsg}
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {getActiveOrders(orders).length === 0 ? (
            <p style={{ color: '#6b7280' }}>No orders received yet.</p>
          ) : (
            getActiveOrders(orders).map((ord) => {
              const info = extractOrderDetails(ord);
              const isNew = newOrderIds.includes(String(ord.id));
              const statusVal = String(ord.status || 'pending').toLowerCase();

              return (
                <div
                  key={ord.id}
                  style={{
                    border: isNew ? '2px solid #dc2626' : '1px solid #d1d5db',
                    borderRadius: '12px',
                    padding: '14px',
                    background: '#ffffff',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      borderBottom: '1px solid #e5e7eb',
                      paddingBottom: '10px',
                      marginBottom: '10px',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: '1rem', color: '#14532D' }}>
                        Order #{ord.invoiceNumber || ord.id}
                      </strong>
                      <span style={{ marginLeft: '8px', fontSize: '0.76rem', color: '#6b7280' }}>
                        {ord.createdAt ? new Date(ord.createdAt).toLocaleString() : ''}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: '999px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          background:
                            statusVal === 'accepted'
                              ? '#dcfce7'
                              : statusVal === 'cancelled'
                              ? '#fee2e2'
                              : '#fef9c3',
                          color:
                            statusVal === 'accepted'
                              ? '#14532D'
                              : statusVal === 'cancelled'
                              ? '#991b1b'
                              : '#854d0e',
                        }}
                      >
                        {statusVal}
                      </span>
                      <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#14532D' }}>
                        à§³{info.grandTotal}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      marginBottom: '10px',
                      fontSize: '0.86rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <strong>Customer:</strong> {info.name}
                        {info.phone && (
                          <span style={{ marginLeft: '10px', fontWeight: 700, color: '#111827' }}>
                            ðŸ“ž {info.phone}
                          </span>
                        )}
                      </div>

                      {info.phone && (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <a
                            href={`tel:${info.phone}`}
                            style={{
                              padding: '5px 10px',
                              borderRadius: '7px',
                              background: '#14532D',
                              color: '#ffffff',
                              textDecoration: 'none',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                            }}
                          >
                            Call
                          </a>
                          <a
                            href={formatWhatsAppUrl(info.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              padding: '5px 10px',
                              borderRadius: '7px',
                              background: '#16a34a',
                              color: '#ffffff',
                              textDecoration: 'none',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                            }}
                          >
                            WhatsApp
                          </a>
                        </div>
                      )}
                    </div>

                    <div style={{ marginTop: '6px', color: '#374151' }}>
                      <strong>Address:</strong> {info.address}
                    </div>
                  </div>

                  <div
                    style={{
                      border: '1px solid #e5e7eb',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      marginBottom: '10px',
                      background: '#ffffff',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#14532D', marginBottom: '6px' }}>
                      Items ({info.items.length})
                    </div>
                    {info.items.length === 0 ? (
                      <div style={{ fontSize: '0.82rem', color: '#6b7280' }}>No items listed</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.84rem' }}>
                        {info.items.map((it, i) => {
                          const unit = Math.max(0, Number(it.price || 0) - Number(it.discount || 0));
                          const qty = Math.max(1, Number(it.qty || 1));
                          return (
                            <div
                              key={i}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                borderBottom: '1px dashed #f3f4f6',
                                paddingBottom: '3px',
                              }}
                            >
                              <span>
                                {i + 1}. {it.name} Ã— {qty}
                              </span>
                              <strong>à§³{unit * qty}</strong>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div
                      style={{
                        marginTop: '8px',
                        paddingTop: '8px',
                        borderTop: '1px solid #e5e7eb',
                        fontSize: '0.82rem',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '14px',
                        color: '#374151',
                      }}
                    >
                      <span>Subtotal: <strong>à§³{info.subtotal}</strong></span>
                      <span>Discount: <strong>à§³{info.discount}</strong></span>
                      <span>Delivery: <strong>à§³{info.deliveryCharge}</strong></span>
                      <span style={{ color: '#14532D' }}>
                        Grand Total: <strong>à§³{info.grandTotal}</strong>
                      </span>
                    </div>
                  </div>

                  {addingItemOrderId === ord.id && (
                    <div
                      style={{
                        background: '#f0fdf4',
                        border: '1px solid #86efac',
                        borderRadius: '10px',
                        padding: '10px',
                        marginBottom: '10px',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        alignItems: 'center',
                      }}
                    >
                      <select
                        value={selectedProductId}
                        onChange={(e) => setSelectedProductId(e.target.value)}
                        style={{
                          flex: 1,
                          minWidth: '180px',
                          padding: '7px 9px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#fff',
                          fontSize: '0.84rem',
                        }}
                      >
                        <option value="">-- Select Product to Add --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} â€” à§³{p.price}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min="1"
                        value={extraItemQty}
                        onChange={(e) => setExtraItemQty(Math.max(1, Number(e.target.value || 1)))}
                        style={{
                          width: '70px',
                          padding: '7px 8px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '0.84rem',
                        }}
                      />

                      <button
                        type="button"
                        onClick={() => handleAddProductToOrder(ord)}
                        style={{
                          padding: '7px 12px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#14532D',
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                        }}
                      >
                        Save Item
                      </button>

                      <button
                        type="button"
                        onClick={() => setAddingItemOrderId(null)}
                        style={{
                          padding: '7px 10px',
                          borderRadius: '8px',
                          border: '1px solid #d1d5db',
                          background: '#fff',
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {statusVal !== 'accepted' && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrders((prev) =>
                            prev.map((item) =>
                              String(item.id) === String(ord.id)
                                ? { ...item, status: 'accepted' }
                                : item
                            )
                          );
                          handleOrderStatus(ord.id, 'accepted');
                        }}
                        style={{
                          padding: '7px 12px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#15803D',
                          color: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                        }}
                      >
                        âœ“ Accept
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOrderStatus(ord.id, 'cancelled')}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: '1px solid #fca5a5',
                        background: '#fef2f2',
                        color: '#b91c1c',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                      }}
                    >
                      âœ• Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOrders((prev) =>
                          prev.map((item) =>
                            String(item.id) === String(ord.id)
                              ? { ...item, status: 'delivered', deliveredAt: new Date().toISOString() }
                              : item
                          )
                        );
                        handleOrderStatus(ord.id, 'delivered');
                      }}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#0f766e',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                      }}
                    >
                      ðŸšš Delivered
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAddingItemOrderId(addingItemOrderId === ord.id ? null : ord.id);
                        setSelectedProductId('');
                        setExtraItemQty(1);
                      }}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: '1px solid #14532D',
                        background: '#f0fdf4',
                        color: '#14532D',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                      }}
                    >
                      + Add More Product
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setReceiptOrder(ord);
                        setReceiptModalOpen(true);
                      }}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: '1px solid #111827',
                        background: '#111827',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                      }}
                    >
                      ðŸ–¨ Print Money Receipt
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Sales Tab */}
      {activeTab === 'sales' && (() => {
        const deliveredList = orders.filter(
          (o) => String(o.status || '').toLowerCase() === 'delivered'
        );
        const visibleSales = deliveredList.filter((ord) => {
          const dayStr = toLocalDateInputValue(getOrderEventDate(ord));
          if (salesDateFilter && dayStr !== salesDateFilter) return false;
          if (salesFromDate && (!dayStr || dayStr < salesFromDate)) return false;
          if (salesToDate && (!dayStr || dayStr > salesToDate)) return false;
          return true;
        });

        const summary = visibleSales.reduce(
          (acc, ord) => {
            const det = extractOrderDetails(ord);
            acc.productPriceTotal += Number(det.subtotal || 0);
            acc.deliveryChargeTotal += Number(det.deliveryCharge || 0);
            acc.discountTotal += Number(det.discount || 0);
            acc.grandTotal += Number(det.grandTotal || 0);
            return acc;
          },
          { productPriceTotal: 0, deliveryChargeTotal: 0, discountTotal: 0, grandTotal: 0 }
        );

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #d1d5db',
                borderRadius: '12px',
                padding: '14px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '12px',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#14532D', marginBottom: '4px' }}>
                    Exact Date
                  </label>
                  <input
                    type="date"
                    value={salesDateFilter}
                    onChange={(e) => {
                      setSalesDateFilter(e.target.value);
                      if (e.target.value) {
                        setSalesFromDate('');
                        setSalesToDate('');
                      }
                    }}
                    style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                    From Date
                  </label>
                  <input
                    type="date"
                    value={salesFromDate}
                    onChange={(e) => {
                      setSalesFromDate(e.target.value);
                      if (e.target.value) setSalesDateFilter('');
                    }}
                    style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#374151', marginBottom: '4px' }}>
                    To Date
                  </label>
                  <input
                    type="date"
                    value={salesToDate}
                    onChange={(e) => {
                      setSalesToDate(e.target.value);
                      if (e.target.value) setSalesDateFilter('');
                    }}
                    style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.84rem' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSalesDateFilter('');
                    setSalesFromDate('');
                    setSalesToDate('');
                  }}
                  style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#f9fafb', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  Reset Date Filter
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '10px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#14532D' }}>Product Price ({visibleSales.length})</div>
                  <div style={{ fontSize: '1rem', fontWeight: 900, color: '#14532D' }}>à§³{summary.productPriceTotal}</div>
                </div>
                <div style={{ background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: '10px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#1d4ed8' }}>Delivery Charge</div>
                  <div style={{ fontSize: '1rem', fontWeight: 900, color: '#1d4ed8' }}>à§³{summary.deliveryChargeTotal}</div>
                </div>
                <div style={{ background: '#14532D', borderRadius: '10px', padding: '8px 14px', color: '#ffffff' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, opacity: 0.9 }}>Total Sales</div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 900 }}>à§³{summary.grandTotal}</div>
                </div>
              </div>
            </div>

            {visibleSales.length === 0 ? (
              <p style={{ color: '#6b7280' }}>No delivered sales for this date.</p>
            ) : (
              visibleSales.map((ord) => {
                const info = extractOrderDetails(ord);
                const dt = getOrderEventDate(ord);
                return (
                  <div
                    key={ord.id}
                    style={{ border: '1px solid #d1d5db', borderRadius: '12px', padding: '14px', background: '#ffffff' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                      <div>
                        <strong style={{ color: '#14532D' }}>Order #{ord.invoiceNumber || ord.id}</strong>
                        <span style={{ marginLeft: '8px', fontSize: '0.78rem', color: '#6b7280' }}>
                          Delivered: {dt ? new Date(dt).toLocaleString() : ''}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ padding: '3px 10px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 700, background: '#ccfbf1', color: '#0f766e' }}>
                          DELIVERED
                        </span>
                        <strong style={{ color: '#14532D' }}>à§³{info.grandTotal}</strong>
                      </div>
                    </div>

                    <div style={{ fontSize: '0.84rem', color: '#374151', marginBottom: '8px' }}>
                      <strong>Customer:</strong> {info.name} {info.phone ? `(ðŸ“ž ${info.phone})` : ''} â€” {info.address}
                    </div>

                    <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px', padding: '8px 10px', marginBottom: '8px', fontSize: '0.83rem' }}>
                      <div style={{ fontWeight: 700, color: '#14532D', marginBottom: '4px' }}>Products</div>
                      {info.items.map((it, idx) => {
                        const unit = Math.max(0, Number(it.price || 0) - Number(it.discount || 0));
                        const qty = Math.max(1, Number(it.qty || 1));
                        return (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>{it.name} Ã— {qty}</span>
                            <strong>à§³{unit * qty}</strong>
                          </div>
                        );
                      })}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '0.83rem', marginBottom: '10px', color: '#111827' }}>
                      <span>Product Price: <strong>à§³{info.subtotal}</strong></span>
                      <span style={{ color: '#1d4ed8' }}>Delivery Charge: <strong>à§³{info.deliveryCharge}</strong></span>
                      <span>Discount: <strong>à§³{info.discount}</strong></span>
                      <span style={{ color: '#14532D' }}>Total: <strong>à§³{info.grandTotal}</strong></span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setReceiptOrder(ord);
                        setReceiptModalOpen(true);
                      }}
                      style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #111827', background: '#111827', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                    >
                      ðŸ–¨ Print Money Receipt
                    </button>
                  </div>
                );
              })
            )}
          </div>
        );
      })()}

      {/* Products Tab (Add, Edit & Delete with Device Photo Upload) */}
      {activeTab === 'products' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const chosenCat = categories.find((c) => String(c.id) === String(newProduct.categoryId));
              const descText = newProduct.description.trim();
              handleCreateItem(
                'product',
                {
                  name: newProduct.name.trim(),
                  price: Number(newProduct.price || 0),
                  discount: Number(newProduct.discount || 0),
                  categoryId: newProduct.categoryId || '',
                  categoryName: chosenCat?.name || '',
                  priority: Number(newProduct.priority || 999),
                  stock: Number(newProduct.stock || 0),
                  quantity: Number(newProduct.stock || 0),
                  description: descText,
                  details: descText,
                  imageUrl: newProduct.imageUrl.trim(),
                },
                () =>
                  setNewProduct({
                    name: '',
                    price: '',
                    discount: '0',
                    categoryId: '',
                    priority: '999',
                    stock: '',
                    description: '',
                    imageUrl: '',
                  })
              );
            }}
            style={{
              border: '1px solid #d1d5db',
              borderRadius: '12px',
              padding: '14px',
              background: '#ffffff',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
              gap: '10px',
              alignItems: 'end',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Name</label>
              <input
                type="text"
                required
                placeholder="Product name"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Price (Tk)</label>
              <input
                type="number"
                required
                min="0"
                placeholder="0"
                value={newProduct.price}
                onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                placeholder="0"
                value={newProduct.discount}
                onChange={(e) => setNewProduct({ ...newProduct, discount: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Category</label>
                <button
                  type="button"
                  onClick={() => setShowQuickCat((v) => !v)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#14532D',
                    fontWeight: 700,
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {showQuickCat ? 'Close' : '+ New'}
                </button>
              </div>
              <select
                value={newProduct.categoryId}
                onChange={(e) => setNewProduct({ ...newProduct, categoryId: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#fff' }}
              >
                <option value="">-- Select Category --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Priority</label>
              <input
                type="number"
                placeholder="999"
                value={newProduct.priority}
                onChange={(e) => setNewProduct({ ...newProduct, priority: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Stock / Quantity</label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 50"
                value={newProduct.stock}
                onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div style={{ gridColumn: 'span 2' }}>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Description</label>
              <textarea
                rows={2}
                placeholder="Product description..."
                value={newProduct.description}
                onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db', resize: 'vertical' }}
              />
            </div>

            <div style={{ gridColumn: 'span 2' }}>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Upload Photo from Device</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #14532D',
                    background: '#f0fdf4',
                    color: '#14532D',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  {uploadingKey === 'product' ? 'Uploading...' : 'Upload Photo from Device'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) =>
                      handleDevicePicChange(e, 'product', 'products', (url) =>
                        setNewProduct((prev) => ({ ...prev, imageUrl: url }))
                      )
                    }
                  />
                </label>
                {newProduct.imageUrl && (
                  <img
                    src={newProduct.imageUrl}
                    alt="Preview"
                    style={{ width: '38px', height: '38px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #d1d5db' }}
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={uploadingKey === 'product'}
              style={{
                padding: '9px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#14532D',
                color: '#fff',
                fontWeight: 700,
                cursor: uploadingKey === 'product' ? 'not-allowed' : 'pointer',
              }}
            >
              + Add Product
            </button>

            {showQuickCat && (
              <div
                style={{
                  gridColumn: '1 / -1',
                  background: '#f0fdf4',
                  border: '1px solid #86efac',
                  borderRadius: '10px',
                  padding: '10px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  alignItems: 'center',
                }}
              >
                <strong style={{ fontSize: '0.8rem', color: '#14532D' }}>New Category:</strong>
                <input
                  type="text"
                  placeholder="Category name"
                  value={quickCatName}
                  onChange={(e) => setQuickCatName(e.target.value)}
                  style={{ padding: '6px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#fff' }}
                />
                <input
                  type="number"
                  placeholder="Priority"
                  value={quickCatPriority}
                  onChange={(e) => setQuickCatPriority(e.target.value)}
                  style={{ width: '100px', padding: '6px 9px', borderRadius: '7px', border: '1px solid #cbd5e1', background: '#fff' }}
                />
                <button
                  type="button"
                  onClick={handleQuickCategoryCreate}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '7px',
                    border: 'none',
                    background: '#14532D',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  Save
                </button>
              </div>
            )}
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))', gap: '10px' }}>
            {products.map((p) => {
              const disc = Number(p.discount || 0);
              const finalPrice =
                disc > 0
                  ? Math.max(0, Math.round(Number(p.price || 0) - (Number(p.price || 0) * disc) / 100))
                  : Number(p.price || 0);
              const desc = p.description || p.details || '';
              return (
                <div
                  key={p.id}
                  style={{
                    border: '1px solid #e5e7eb',
                    borderRadius: '10px',
                    padding: '10px',
                    background: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div>
                    {p.imageUrl && (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        style={{
                          width: '100%',
                          height: '110px',
                          objectFit: 'cover',
                          borderRadius: '8px',
                          marginBottom: '8px',
                          border: '1px solid #f3f4f6',
                        }}
                      />
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <div style={{ fontWeight: 700 }}>{p.name}</div>
                      <span style={{ fontSize: '0.72rem', color: '#6b7280', fontWeight: 700 }}>
                        P: {p.priority ?? 999}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: '#15803D', fontWeight: 700 }}>
                      à§³{finalPrice}{' '}
                      {disc > 0 && (
                        <span style={{ fontSize: '0.76rem', color: '#b91c1c' }}>
                          (-{disc}% from à§³{p.price})
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#374151', marginTop: '2px' }}>
                      {p.categoryName ? `Category: ${p.categoryName} · ` : ''}
                      Stock: <strong>{p.stock ?? p.quantity ?? 0}</strong>
                    </div>
                    {desc && (
                      <div style={{ fontSize: '0.76rem', color: '#6b7280', marginTop: '4px' }}>
                        {desc}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => openSlideEditor('product', p)}
                      style={{
                        flex: 1,
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #14532D',
                        background: '#f0fdf4',
                        color: '#14532D',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem('product', p.id, p.name)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #fca5a5',
                        background: '#fef2f2',
                        color: '#b91c1c',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Categories Tab (Add, Edit & Delete with Device Photo Upload) */}
      {activeTab === 'categories' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreateItem(
                'category',
                {
                  name: newCategory.name.trim(),
                  discount: Number(newCategory.discount || 0),
                  priority: Number(newCategory.priority || 999),
                  imageUrl: newCategory.imageUrl.trim(),
                },
                () => setNewCategory({ name: '', discount: '0', priority: '999', imageUrl: '' })
              );
            }}
            style={{
              border: '1px solid #d1d5db',
              borderRadius: '12px',
              padding: '14px',
              background: '#ffffff',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: '10px',
              alignItems: 'end',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Category Name</label>
              <input
                type="text"
                required
                placeholder="Category name"
                value={newCategory.name}
                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                placeholder="0"
                value={newCategory.discount}
                onChange={(e) => setNewCategory({ ...newCategory, discount: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Priority</label>
              <input
                type="number"
                placeholder="999"
                value={newCategory.priority}
                onChange={(e) => setNewCategory({ ...newCategory, priority: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Upload Photo from Device</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #14532D',
                    background: '#f0fdf4',
                    color: '#14532D',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  {uploadingKey === 'category' ? 'Uploading...' : 'Upload Photo from Device'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) =>
                      handleDevicePicChange(e, 'category', 'categories', (url) =>
                        setNewCategory((prev) => ({ ...prev, imageUrl: url }))
                      )
                    }
                  />
                </label>
                {newCategory.imageUrl && (
                  <img
                    src={newCategory.imageUrl}
                    alt="Preview"
                    style={{ width: '36px', height: '36px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #d1d5db' }}
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={uploadingKey === 'category'}
              style={{
                padding: '9px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#14532D',
                color: '#fff',
                fontWeight: 700,
                cursor: uploadingKey === 'category' ? 'not-allowed' : 'pointer',
              }}
            >
              + Add Category
            </button>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
            {categories.map((c) => (
              <div
                key={c.id}
                style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: '10px',
                  padding: '10px',
                  background: '#fff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {c.imageUrl && (
                    <img
                      src={c.imageUrl}
                      alt={c.name}
                      style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #e5e7eb' }}
                    />
                  )}
                  <div>
                    <div style={{ fontWeight: 700 }}>{c.name}</div>
                    <div style={{ fontSize: '0.78rem', color: '#6b7280' }}>
                      Discount: {c.discount || 0}% · Priority: {c.priority ?? 999}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => openSlideEditor('category', c)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #14532D',
                      background: '#f0fdf4',
                      color: '#14532D',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem('category', c.id, c.name)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #fca5a5',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Banners Tab (Add, Edit & Delete with Device Photo Upload) */}
      {activeTab === 'banners' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCreateItem(
                'banner',
                {
                  title: newBanner.title.trim(),
                  link: newBanner.link.trim() || '/',
                  priority: Number(newBanner.priority || 999),
                  imageUrl: newBanner.imageUrl.trim(),
                },
                () => setNewBanner({ title: '', link: '/', priority: '999', imageUrl: '' })
              );
            }}
            style={{
              border: '1px solid #d1d5db',
              borderRadius: '12px',
              padding: '14px',
              background: '#ffffff',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: '10px',
              alignItems: 'end',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Banner Title</label>
              <input
                type="text"
                required
                placeholder="Banner title"
                value={newBanner.title}
                onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Banner Click Link</label>
              <input
                type="text"
                placeholder="/"
                value={newBanner.link}
                onChange={(e) => setNewBanner({ ...newBanner, link: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Priority</label>
              <input
                type="number"
                placeholder="999"
                value={newBanner.priority}
                onChange={(e) => setNewBanner({ ...newBanner, priority: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Banner Upload (Device)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #14532D',
                    background: '#f0fdf4',
                    color: '#14532D',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  {uploadingKey === 'banner' ? 'Uploading...' : 'Upload Photo from Device'}
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) =>
                      handleDevicePicChange(e, 'banner', 'banners', (url) =>
                        setNewBanner((prev) => ({ ...prev, imageUrl: url }))
                      )
                    }
                  />
                </label>
                {newBanner.imageUrl && (
                  <img
                    src={newBanner.imageUrl}
                    alt="Preview"
                    style={{ width: '36px', height: '36px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #d1d5db' }}
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={uploadingKey === 'banner'}
              style={{
                padding: '9px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#14532D',
                color: '#fff',
                fontWeight: 700,
                cursor: uploadingKey === 'banner' ? 'not-allowed' : 'pointer',
              }}
            >
              + Add Banner
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {banners.map((b) => (
              <div
                key={b.id}
                style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: '10px',
                  padding: '10px',
                  background: '#fff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {b.imageUrl && (
                    <img
                      src={b.imageUrl}
                      alt={b.title || b.id}
                      style={{ width: '64px', height: '38px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #e5e7eb' }}
                    />
                  )}
                  <div>
                    <div style={{ fontWeight: 700 }}>{b.title || b.id}</div>
                    <div style={{ fontSize: '0.78rem', color: '#6b7280' }}>
                      Link: <span style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{b.link || '/'}</span> · Priority: {b.priority ?? 999}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => openSlideEditor('banner', b)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #14532D',
                      background: '#f0fdf4',
                      color: '#14532D',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem('banner', b.id, b.title || b.id)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #fca5a5',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Areas Tab */}
      {activeTab === 'areas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const chargeNum = Number(newArea.charge || 0);
              handleCreateItem(
                'area',
                {
                  name: newArea.name.trim(),
                  district: newArea.district.trim() || 'Dhaka',
                  charge: chargeNum,
                  deliveryCharge: chargeNum,
                  priority: Number(newArea.priority || 999),
                },
                () => setNewArea({ name: '', district: 'Dhaka', charge: '', priority: '999' })
              );
            }}
            style={{
              border: '1px solid #d1d5db',
              borderRadius: '12px',
              padding: '14px',
              background: '#ffffff',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '10px',
              alignItems: 'end',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Area Name</label>
              <input
                type="text"
                required
                placeholder="Area name"
                value={newArea.name}
                onChange={(e) => setNewArea({ ...newArea, name: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>District</label>
              <input
                type="text"
                placeholder="Dhaka"
                value={newArea.district}
                onChange={(e) => setNewArea({ ...newArea, district: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Delivery Charge (Tk)</label>
              <input
                type="number"
                required
                min="0"
                placeholder="0"
                value={newArea.charge}
                onChange={(e) => setNewArea({ ...newArea, charge: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>Priority</label>
              <input
                type="number"
                placeholder="999"
                value={newArea.priority}
                onChange={(e) => setNewArea({ ...newArea, priority: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <button
              type="submit"
              style={{
                padding: '9px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#14532D',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              + Add Area
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {areas.map((a) => (
              <div
                key={a.id}
                style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: '10px',
                  padding: '10px',
                  background: '#fff',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {a.name} {a.district ? `(${a.district})` : ''}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#15803D' }}>
                    Delivery Charge: à§³{a.charge ?? a.deliveryCharge ?? 0} · Priority: {a.priority ?? 999}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => openSlideEditor('area', a)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #14532D',
                      background: '#f0fdf4',
                      color: '#14532D',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem('area', a.id, a.name)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #fca5a5',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coupon Tab */}
      {activeTab === 'coupons' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <form
            onSubmit={handleCreateCoupon}
            style={{
              border: '1px solid #e5e7eb',
              borderRadius: '12px',
              padding: '14px',
              background: '#ffffff',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '10px',
              alignItems: 'end',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>
                Coupon Code
              </label>
              <input
                type="text"
                required
                placeholder="e.g. FRESH10"
                value={couponForm.code}
                onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>
                Discount Type
              </label>
              <select
                value={couponForm.type}
                onChange={(e) => setCouponForm({ ...couponForm, type: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#fff' }}
              >
                <option value="percent">Percentage (%)</option>
                <option value="tk">Fixed Amount (Tk)</option>
                <option value="free_delivery">Free Delivery</option>
              </select>
            </div>

            {couponForm.type !== 'free_delivery' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>
                  {couponForm.type === 'percent' ? 'Discount (%)' : 'Discount (Tk)'}
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={couponForm.type === 'percent' ? '100' : undefined}
                  placeholder={couponForm.type === 'percent' ? '10' : '50'}
                  value={couponForm.value}
                  onChange={(e) => setCouponForm({ ...couponForm, value: e.target.value })}
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '4px' }}>
                Min Order Amount (Product Tk)
              </label>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={couponForm.minOrderAmount}
                onChange={(e) => setCouponForm({ ...couponForm, minOrderAmount: e.target.value })}
                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
              />
            </div>

            <button
              type="submit"
              style={{
                padding: '9px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#14532D',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              + Add Coupon
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {coupons.length === 0 ? (
              <p style={{ color: '#6b7280' }}>No coupons created yet.</p>
            ) : (
              coupons.map((cp) => (
                <div
                  key={cp.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    background: '#fff',
                  }}
                >
                  <div>
                    <strong style={{ color: '#14532D', fontSize: '0.95rem' }}>{cp.code}</strong>
                    <span style={{ marginLeft: '10px', fontSize: '0.84rem', color: '#374151' }}>
                      {cp.type === 'free_delivery'
                        ? 'Free Delivery'
                        : cp.type === 'percent'
                        ? `${cp.value}% off products`
                        : `à§³${cp.value} off products`}
                    </span>
                    <div style={{ fontSize: '0.78rem', color: '#6b7280' }}>
                      Min Order Amount (Product Subtotal): à§³{Number(cp.minOrderAmount || 0)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoupon(cp.id)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #fca5a5',
                      background: '#fef2f2',
                      color: '#b91c1c',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Side-Slidable Edit Drawer */}
      {slideEdit.open && slideEdit.data && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            justifyContent: 'flex-end',
            background: 'rgba(15, 23, 42, 0.45)',
          }}
          onClick={closeSlideEditor}
        >
          <form
            onSubmit={handleSaveSlideEdit}
            style={{
              width: '100%',
              maxWidth: '420px',
              height: '100vh',
              background: '#ffffff',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              overflowY: 'auto',
              boxShadow: '-10px 0 30px rgba(0,0,0,0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid #e5e7eb',
                paddingBottom: '10px',
              }}
            >
              <h2 style={{ margin: 0, fontSize: '1.05rem', color: '#14532D', textTransform: 'capitalize' }}>
                Edit {slideEdit.type}
              </h2>
              <button
                type="button"
                onClick={closeSlideEditor}
                style={{
                  border: '1px solid #d1d5db',
                  background: '#f9fafb',
                  borderRadius: '8px',
                  padding: '5px 9px',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                âœ•
              </button>
            </div>

            {slideEdit.type === 'product' && (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Name</label>
                  <input
                    type="text"
                    value={slideEdit.data.name || ''}
                    onChange={(e) =>
                      setSlideEdit({ ...slideEdit, data: { ...slideEdit.data, name: e.target.value } })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Price (Tk)</label>
                  <input
                    type="number"
                    value={slideEdit.data.price ?? ''}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: { ...slideEdit.data, price: Number(e.target.value) },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={slideEdit.data.discount ?? 0}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: { ...slideEdit.data, discount: Number(e.target.value) },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Category</label>
                  <select
                    value={slideEdit.data.categoryId || ''}
                    onChange={(e) => {
                      const cat = categories.find((c) => String(c.id) === String(e.target.value));
                      setSlideEdit({
                        ...slideEdit,
                        data: {
                          ...slideEdit.data,
                          categoryId: e.target.value,
                          categoryName: cat?.name || '',
                        },
                      });
                    }}
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#fff' }}
                  >
                    <option value="">-- Select Category --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Stock / Quantity</label>
                  <input
                    type="number"
                    min="0"
                    value={slideEdit.data.stock ?? slideEdit.data.quantity ?? 0}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: {
                          ...slideEdit.data,
                          stock: Number(e.target.value),
                          quantity: Number(e.target.value),
                        },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Priority</label>
                  <input
                    type="number"
                    value={slideEdit.data.priority ?? 999}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: { ...slideEdit.data, priority: Number(e.target.value) },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Description</label>
                  <textarea
                    rows={3}
                    value={slideEdit.data.description || ''}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: { ...slideEdit.data, description: e.target.value },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                    Change Photo from Device
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #14532D',
                        background: '#f0fdf4',
                        color: '#14532D',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                      }}
                    >
                      {uploadingKey === 'edit-product' ? 'Uploading...' : 'Upload Photo from Device'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) =>
                          handleDevicePicChange(e, 'edit-product', 'products', (url) =>
                            setSlideEdit((prev) => ({
                              ...prev,
                              data: { ...prev.data, imageUrl: url },
                            }))
                          )
                        }
                      />
                    </label>
                    {slideEdit.data.imageUrl && (
                      <img
                        src={slideEdit.data.imageUrl}
                        alt="Product preview"
                        style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #d1d5db' }}
                      />
                    )}
                  </div>
                </div>
              </>
            )}

            {slideEdit.type === 'category' && (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Category Name</label>
                  <input
                    type="text"
                    value={slideEdit.data.name || ''}
                    onChange={(e) =>
                      setSlideEdit({ ...slideEdit, data: { ...slideEdit.data, name: e.target.value } })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Discount (%)</label>
                  <input
                    type="number"
                    value={slideEdit.data.discount ?? 0}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: { ...slideEdit.data, discount: Number(e.target.value) },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Priority</label>
                  <input
                    type="number"
                    value={slideEdit.data.priority ?? 999}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: { ...slideEdit.data, priority: Number(e.target.value) },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                    Change Photo from Device
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #14532D',
                        background: '#f0fdf4',
                        color: '#14532D',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                      }}
                    >
                      {uploadingKey === 'edit-category' ? 'Uploading...' : 'Upload Photo from Device'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) =>
                          handleDevicePicChange(e, 'edit-category', 'categories', (url) =>
                            setSlideEdit((prev) => ({
                              ...prev,
                              data: { ...prev.data, imageUrl: url },
                            }))
                          )
                        }
                      />
                    </label>
                    {slideEdit.data.imageUrl && (
                      <img
                        src={slideEdit.data.imageUrl}
                        alt="Category preview"
                        style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #d1d5db' }}
                      />
                    )}
                  </div>
                </div>
              </>
            )}

            {slideEdit.type === 'banner' && (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Banner Title</label>
                  <input
                    type="text"
                    value={slideEdit.data.title || ''}
                    onChange={(e) =>
                      setSlideEdit({ ...slideEdit, data: { ...slideEdit.data, title: e.target.value } })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Banner Click Link</label>
                  <input
                    type="text"
                    value={slideEdit.data.link || ''}
                    onChange={(e) =>
                      setSlideEdit({ ...slideEdit, data: { ...slideEdit.data, link: e.target.value } })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Priority</label>
                  <input
                    type="number"
                    value={slideEdit.data.priority ?? 999}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: { ...slideEdit.data, priority: Number(e.target.value) },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                    Change Banner Photo from Device
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #14532D',
                        background: '#f0fdf4',
                        color: '#14532D',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                      }}
                    >
                      {uploadingKey === 'edit-banner' ? 'Uploading...' : 'Upload Photo from Device'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) =>
                          handleDevicePicChange(e, 'edit-banner', 'banners', (url) =>
                            setSlideEdit((prev) => ({
                              ...prev,
                              data: { ...prev.data, imageUrl: url },
                            }))
                          )
                        }
                      />
                    </label>
                    {slideEdit.data.imageUrl && (
                      <img
                        src={slideEdit.data.imageUrl}
                        alt="Banner preview"
                        style={{ width: '64px', height: '38px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #d1d5db' }}
                      />
                    )}
                  </div>
                </div>
              </>
            )}

            {slideEdit.type === 'area' && (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Area Name</label>
                  <input
                    type="text"
                    value={slideEdit.data.name || ''}
                    onChange={(e) =>
                      setSlideEdit({ ...slideEdit, data: { ...slideEdit.data, name: e.target.value } })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>District</label>
                  <input
                    type="text"
                    value={slideEdit.data.district || 'Dhaka'}
                    onChange={(e) =>
                      setSlideEdit({ ...slideEdit, data: { ...slideEdit.data, district: e.target.value } })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>
                    Delivery Charge (Tk)
                  </label>
                  <input
                    type="number"
                    value={slideEdit.data.charge ?? slideEdit.data.deliveryCharge ?? 0}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: {
                          ...slideEdit.data,
                          charge: Number(e.target.value),
                          deliveryCharge: Number(e.target.value),
                        },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600 }}>Priority</label>
                  <input
                    type="number"
                    value={slideEdit.data.priority ?? 999}
                    onChange={(e) =>
                      setSlideEdit({
                        ...slideEdit,
                        data: { ...slideEdit.data, priority: Number(e.target.value) },
                      })
                    }
                    style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                </div>
              </>
            )}

            <div
              style={{
                position: 'sticky',
                bottom: 0,
                zIndex: 20,
                marginTop: 'auto',
                paddingTop: '10px',
                paddingBottom: '12px',
                background: '#ffffff',
                borderTop: '1px solid #e5e7eb',
                display: 'flex',
                gap: '8px',
              }}
            >
              <button
                type="button"
                onClick={closeSlideEditor}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  background: '#f9fafb',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  flex: 1.5,
                  padding: '10px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#14532D',
                  color: '#fff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      <MoneyReceiptModal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        initialOrder={receiptOrder}
        allOrders={orders}
      />
    </main>
  );
}