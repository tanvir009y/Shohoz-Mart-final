'use client';

import React, { useEffect, useState } from 'react';

function normalizeOrderForReceipt(order) {
  const customerObj = order?.customer && typeof order.customer === 'object' ? order.customer : {};
  const name = customerObj.name || order?.customerName || 'Customer';
  const phone = customerObj.phone || order?.customerPhone || '';
  const area = order?.areaName || order?.area || customerObj.area || '';
  const district = order?.district || customerObj.district || 'Mymensingh';
  const road = order?.roadDetails || customerObj.roadDetails || '';
  const address =
    customerObj.address ||
    order?.address ||
    [road, area, district].filter(Boolean).join(', ') ||
    'Mymensingh Sadar';

  const items = Array.isArray(order?.items) ? order.items : [];
  const subtotal = items.reduce((sum, it) => {
    const unit = Math.max(0, Number(it.price || 0) - Number(it.discount || 0));
    const qty = Math.max(1, Number(it.qty || 1));
    return sum + unit * qty;
  }, 0);

  const itemDiscounts = items.reduce((sum, it) => {
    const disc = Math.max(0, Number(it.discount || 0));
    const qty = Math.max(1, Number(it.qty || 1));
    return sum + disc * qty;
  }, 0);

  const extraDiscount = Math.max(
    0,
    Number(order?.extraDiscount ?? order?.couponDiscount ?? 0)
  );
  const totalDiscount = itemDiscounts + extraDiscount;
  const deliveryCharge = Math.max(0, Number(order?.deliveryCharge ?? 0));
  const grandTotal = Math.max(0, subtotal - extraDiscount + deliveryCharge);

  return {
    id: order?.id || '',
    invoiceNumber: order?.invoiceNumber || String(order?.id || '').slice(-6) || '01',
    createdAt: order?.createdAt || new Date().toISOString(),
    name,
    phone,
    address,
    items,
    subtotal,
    itemDiscounts,
    extraDiscount,
    totalDiscount,
    deliveryCharge,
    grandTotal,
  };
}

function SingleReceiptSlip({ order }) {
  if (!order) {
    return <div className="receipt-blank" style={{ width: '100%', height: '100%' }} />;
  }

  const r = normalizeOrderForReceipt(order);
  const formattedDate = new Date(r.createdAt).toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const siteOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.facebook.com/shohozmart';
  const redirectTarget = `${siteOrigin}/?invoice=${encodeURIComponent(r.invoiceNumber)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(redirectTarget)}`;

  return (
    <div
      className="receipt-slip"
      style={{
        background: '#ffffff',
        color: '#111827',
        padding: '8px 6px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '0.68rem',
        lineHeight: 1.32,
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '5px' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            fontWeight: 900,
            fontSize: '0.96rem',
            color: '#111827',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '18px',
              height: '18px',
              borderRadius: '4px',
              background: '#111827',
              color: '#ffffff',
              fontSize: '0.68rem',
              fontWeight: 800,
            }}
          >
            S
          </span>
          <span>Shohoz Mart</span>
        </div>
        <div style={{ fontSize: '0.66rem', color: '#374151', marginTop: '1px' }}>
          Mymensingh Sadar
        </div>
        <div style={{ fontSize: '0.58rem', color: '#4b5563', marginTop: '1px' }}>
          www.facebook.com/shohozmart | Helpline: 01822211566
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          margin: '6px 0',
        }}
      >
        <div style={{ flex: 1, height: '1.5px', background: '#111827' }} />
        <div
          style={{
            border: '1.5px solid #111827',
            borderRadius: '999px',
            padding: '1px 10px',
            fontWeight: 800,
            fontSize: '0.76rem',
          }}
        >
          মানি রিসিট
        </div>
        <div style={{ flex: 1, height: '1.5px', background: '#111827' }} />
      </div>

      <div style={{ fontSize: '0.64rem', marginBottom: '6px', wordBreak: 'break-word' }}>
        <div>
          Date: {formattedDate} · No. {r.invoiceNumber}
        </div>
        <div>
          Customer: {r.name} {r.phone ? `(${r.phone})` : ''}
        </div>
        <div>Address: {r.address}</div>
      </div>

      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: '0.64rem',
          marginBottom: '5px',
        }}
      >
        <thead>
          <tr style={{ borderTop: '1.5px solid #111827', borderBottom: '1.5px solid #111827' }}>
            <th style={{ textAlign: 'left', padding: '3px 2px' }}>পণ্য</th>
            <th style={{ textAlign: 'right', padding: '3px 2px' }}>দাম</th>
            <th style={{ textAlign: 'center', padding: '3px 2px' }}>পরিমাণ</th>
            <th style={{ textAlign: 'right', padding: '3px 2px' }}>মোট</th>
          </tr>
        </thead>
        <tbody>
          {r.items.map((it, idx) => {
            const unit = Math.max(0, Number(it.price || 0) - Number(it.discount || 0));
            const qty = Math.max(1, Number(it.qty || 1));
            const rowTotal = unit * qty;
            return (
              <tr key={idx} style={{ borderBottom: '1px solid #e5e7eb' }}>
                <td style={{ padding: '3px 2px' }}>
                  {idx + 1}. {it.name}
                </td>
                <td style={{ textAlign: 'right', padding: '3px 2px' }}>৳{unit}</td>
                <td style={{ textAlign: 'center', padding: '3px 2px' }}>{qty}</td>
                <td style={{ textAlign: 'right', padding: '3px 2px' }}>৳{rowTotal}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div style={{ fontSize: '0.66rem', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontWeight: 800,
            borderBottom: '1px solid #111827',
            paddingBottom: '2px',
          }}
        >
          <span>সর্বমোট</span>
          <span>৳{r.subtotal}</span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>ডিসকাউন্ট</span>
          <span>৳{r.totalDiscount}</span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderBottom: '1px dashed #9ca3af',
            paddingBottom: '3px',
          }}
        >
          <span>ডেলিভারি চার্জ</span>
          <span>৳{r.deliveryCharge}</span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontWeight: 900,
            fontSize: '0.76rem',
            borderBottom: '1.5px solid #111827',
            padding: '3px 0',
          }}
        >
          <span>সর্বমোট</span>
          <span>৳{r.grandTotal}</span>
        </div>

        <div style={{ paddingTop: '3px', fontSize: '0.62rem' }}>
          <div style={{ fontWeight: 700, marginBottom: '1px' }}>ডিসকাউন্ট পণ্য:</div>
          {r.itemDiscounts > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>পণ্য ছাড়</span>
              <span>৳{r.itemDiscounts}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>অতিরিক্ত ছাড়</span>
            <span>৳{r.extraDiscount}</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontWeight: 800,
              borderTop: '1px solid #111827',
              borderBottom: '1px solid #111827',
              marginTop: '2px',
              padding: '2px 0',
            }}
          >
            <span>সর্বমোট ডিসকাউন্ট</span>
            <span>৳{r.totalDiscount}</span>
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginTop: '6px' }}>
        <div style={{ fontSize: '0.62rem', fontWeight: 600, marginBottom: '4px' }}>
          Shohoz Mart এ কেনাকাটা করার জন্য আপনাকে ধন্যবাদ।
        </div>
        <img
          src={qrUrl}
          alt="Receipt QR"
          style={{ width: '64px', height: '64px', margin: '0 auto', display: 'block' }}
        />
      </div>
    </div>
  );
}

export default function MoneyReceiptModal({ isOpen, onClose, initialOrder, allOrders = [] }) {
  const [slotOrders, setSlotOrders] = useState([null, null, null]);

  useEffect(() => {
    if (isOpen && initialOrder) {
      setSlotOrders([initialOrder, null, null]);
    }
  }, [isOpen, initialOrder]);

  if (!isOpen) return null;

  function setSlot(index, orderId) {
    const found = allOrders.find((o) => String(o.id) === String(orderId)) || null;
    setSlotOrders((prev) => {
      const next = [...prev];
      next[index] = found;
      return next;
    });
  }

  function handlePrintA4() {
    window.print();
  }

  const slotLabels = ['Left Slot (1/3)', 'Middle Slot (2/3)', 'Right Slot (3/3)'];

  return (
    <div
      className="receipt-modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        background: 'rgba(15, 23, 42, 0.65)',
        overflowY: 'auto',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <style>{`
        @page {
          size: A4;
          margin: 4mm;
        }
        @media print {
          html, body {
            width: 210mm !important;
            height: 297mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          body * {
            visibility: hidden !important;
          }
          .a4-print-sheet, .a4-print-sheet * {
            visibility: visible !important;
          }
          .a4-print-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 202mm !important;
            margin: 0 !important;
            padding: 2mm !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            background: #ffffff !important;
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            gap: 4mm !important;
          }
          .receipt-slot-col {
            border-right: none !important;
            padding-right: 0 !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        style={{
          maxWidth: '1120px',
          margin: '0 auto',
          background: '#f8fafc',
          borderRadius: '14px',
          padding: '16px',
          boxShadow: '0 20px 45px rgba(0,0,0,0.28)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="no-print"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '12px',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#14532D' }}>
              Money Receipt — 3 Parts on 1 A4 Sheet (Left / Middle / Right)
            </h2>
            <div style={{ fontSize: '0.78rem', color: '#4b5563' }}>
              Only the slots you assign will print; blank slots stay completely empty on paper.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handlePrintA4}
              style={{
                background: '#14532D',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '8px 16px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🖨️ Print A4 Sheet
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#ffffff',
                color: '#111827',
                border: '1px solid #d1d5db',
                borderRadius: '8px',
                padding: '8px 12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              ✕ Close
            </button>
          </div>
        </div>

        <div
          className="no-print"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '10px',
            marginBottom: '14px',
          }}
        >
          {slotLabels.map((label, idx) => (
            <div
              key={label}
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '8px 10px',
              }}
            >
              <label
                style={{
                  display: 'block',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: '#14532D',
                  marginBottom: '4px',
                }}
              >
                {label}
              </label>
              <select
                value={slotOrders[idx]?.id || ''}
                onChange={(e) => setSlot(idx, e.target.value)}
                style={{
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.8rem',
                  background: '#fff',
                }}
              >
                <option value="">-- Blank (Do Not Print) --</option>
                {allOrders.map((ord) => (
                  <option key={ord.id} value={ord.id}>
                    #{ord.invoiceNumber || String(ord.id).slice(-6)} —{' '}
                    {ord.customer?.name || ord.customerName || 'Customer'} (৳
                    {ord.grandTotal ?? ord.total ?? ord.subtotal ?? 0})
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div
          className="a4-print-sheet"
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: '10px',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '10px',
            alignItems: 'stretch',
          }}
        >
          {slotOrders.map((ord, idx) => (
            <div
              key={idx}
              className="receipt-slot-col"
              style={{
                minHeight: '420px',
                borderRight: idx < 2 ? '1px dashed #cbd5e1' : 'none',
                paddingRight: idx < 2 ? '8px' : '0',
              }}
            >
              <SingleReceiptSlip order={ord} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}