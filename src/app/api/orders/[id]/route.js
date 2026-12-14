import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';

function recalculateTotals(rawOrder, nextItems) {
  const items = Array.isArray(nextItems) ? nextItems : [];
  const subtotal = items.reduce((sum, it) => {
    const unit = Math.max(0, Number(it.price || 0) - Number(it.discount || 0));
    const qty = Math.max(1, Number(it.qty || 1));
    return sum + unit * qty;
  }, 0);

  const deliveryCharge = Number(rawOrder.deliveryCharge ?? 0);
  const extraDiscount = Number(rawOrder.extraDiscount ?? rawOrder.couponDiscount ?? 0);
  const grandTotal = Math.max(0, subtotal + deliveryCharge - extraDiscount);

  return {
    items,
    subtotal,
    productSubtotal: subtotal,
    deliveryCharge,
    extraDiscount,
    couponDiscount: extraDiscount,
    grandTotal,
    total: grandTotal,
  };
}

export async function PATCH(req, context) {
  try {
    const resolvedParams = await context.params;
    const id = resolvedParams?.id;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Order ID is required' }, { status: 400 });
    }

    const body = await req.json();
    const docRef = db.collection('orders').doc(String(id));
    const snap = await docRef.get();

    if (!snap.exists) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const existing = snap.data() || {};
    const updates = {
      updatedAt: new Date().toISOString(),
    };

    if (typeof body.status === 'string' && body.status.trim()) {
      updates.status = body.status.trim();
    }

    if (Array.isArray(body.items)) {
      const calc = recalculateTotals(existing, body.items);
      Object.assign(updates, calc);
    }

    await docRef.set(updates, { merge: true });
    const updatedSnap = await docRef.get();

    return NextResponse.json(
      { success: true, data: { id: updatedSnap.id, ...updatedSnap.data() } },
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/orders/[id] error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(_req, context) {
  try {
    const resolvedParams = await context.params;
    const id = resolvedParams?.id;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Order ID is required' }, { status: 400 });
    }
    await db.collection('orders').doc(String(id)).delete();
    return NextResponse.json({ success: true, id: String(id) }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}