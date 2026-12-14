import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';

const COLLECTION = 'coupons';

function serializeDoc(doc) {
  const data = doc.data() || {};
  return {
    id: doc.id,
    code: String(data.code || '').toUpperCase(),
    type: data.type || 'tk', // 'percent' | 'tk' | 'free_delivery'
    value: Number(data.value || 0),
    minOrderAmount: Number(data.minOrderAmount || 0),
    active: data.active !== false,
    createdAt: data.createdAt || null,
  };
}

export async function GET() {
  try {
    const snap = await db.collection(COLLECTION).get();
    const coupons = snap.docs.map(serializeDoc);
    return NextResponse.json({ success: true, data: coupons }, { status: 200 });
  } catch (err) {
    console.error('GET /api/coupons error:', err);
    return NextResponse.json(
      { success: false, message: 'Failed to load coupons', data: [] },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const code = String(body.code || '').trim().toUpperCase();
    const type = ['percent', 'tk', 'free_delivery'].includes(body.type) ? body.type : 'tk';
    const value = type === 'free_delivery' ? 0 : Math.max(0, Number(body.value || 0));
    const minOrderAmount = Math.max(0, Number(body.minOrderAmount || 0));

    if (!code) {
      return NextResponse.json(
        { success: false, message: 'Coupon code is required' },
        { status: 400 }
      );
    }

    if (type === 'percent' && (value <= 0 || value > 100)) {
      return NextResponse.json(
        { success: false, message: 'Percentage must be between 1 and 100' },
        { status: 400 }
      );
    }

    if (type === 'tk' && value <= 0) {
      return NextResponse.json(
        { success: false, message: 'Amount in Tk must be greater than 0' },
        { status: 400 }
      );
    }

    const existingSnap = await db.collection(COLLECTION).where('code', '==', code).get();
    if (!existingSnap.empty) {
      return NextResponse.json(
        { success: false, message: `Coupon "${code}" already exists` },
        { status: 409 }
      );
    }

    const payload = {
      code,
      type,
      value,
      minOrderAmount,
      active: true,
      createdAt: new Date().toISOString(),
    };

    const ref = await db.collection(COLLECTION).add(payload);
    return NextResponse.json(
      { success: true, data: { id: ref.id, ...payload } },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/coupons error:', err);
    return NextResponse.json(
      { success: false, message: 'Failed to create coupon' },
      { status: 500 }
    );
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    let id = searchParams.get('id');

    if (!id) {
      try {
        const body = await req.json();
        id = body?.id;
      } catch {
        // ignore empty body
      }
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Coupon id is required' },
        { status: 400 }
      );
    }

    await db.collection(COLLECTION).doc(String(id)).delete();
    return NextResponse.json({ success: true, id: String(id) }, { status: 200 });
  } catch (err) {
    console.error('DELETE /api/coupons error:', err);
    return NextResponse.json(
      { success: false, message: 'Failed to delete coupon' },
      { status: 500 }
    );
  }
}