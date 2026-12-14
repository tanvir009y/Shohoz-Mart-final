import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    let query = db.collection('orders').orderBy('createdAt', 'desc');
    if (status) {
      query = db.collection('orders').where('status', '==', status).orderBy('createdAt', 'desc');
    }

    const snapshot = await query.get();
    const orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ success: true, data: orders });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { customer, items, area, deliveryCharge = 0, extraDiscount = 0, paymentMethod = 'COD' } = body;

    const subtotal = items.reduce((sum, item) => {
      const effectivePrice = item.price - (item.discount || 0);
      return sum + effectivePrice * item.qty;
    }, 0);

    const grandTotal = Math.max(0, subtotal + Number(deliveryCharge) - Number(extraDiscount));

    const newOrder = {
      invoiceNumber: `SM-${Date.now().toString().slice(-6)}`,
      customer: {
        name: customer.name,
        phone: customer.phone,
        address: customer.address,
        area: area || '',
      },
      items,
      subtotal,
      deliveryCharge: Number(deliveryCharge),
      extraDiscount: Number(extraDiscount),
      grandTotal,
      paymentMethod,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    const docRef = await db.collection('orders').add(newOrder);
    return NextResponse.json({ success: true, id: docRef.id, data: newOrder }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
