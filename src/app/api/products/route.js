import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

async function parseIncomingBody(request) {
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('multipart/form-data') || ct.includes('application/x-www-form-urlencoded')) {
    const fd = await request.formData();
    const obj = {};
    for (const [k, v] of fd.entries()) {
      if (typeof v === 'string') {
        obj[k] = v;
      }
    }
    return obj;
  }
  const text = await request.text();
  if (!text || !text.trim()) return {};
  return JSON.parse(text);
}

function normalizeImageUrl(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val.startsWith('data:image/') || /^https?:\/\//i.test(val) || val.startsWith('/')) {
    return val;
  }
  return '';
}

export async function GET() {
  try {
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ success: true, data: [] });
    }
    const snap = await db.collection('products').get();
    const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ success: true, data: list });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch products', data: [] },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { success: false, error: 'Database connection is not configured.' },
        { status: 500 }
      );
    }

    const body = await parseIncomingBody(request);
    const name = String(body?.name || '').trim();
    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Product name is required.' },
        { status: 400 }
      );
    }

    const price = Number(body?.price ?? 0);
    const discount = Number(body?.discount ?? 0);
    const priority = Number(body?.priority ?? 999);
    const stockVal = Number(body?.stock ?? body?.quantity ?? 0);
    const description = String(body?.description ?? body?.details ?? '').trim();
    const imageUrl = normalizeImageUrl(body?.imageUrl ?? body?.image ?? '');

    const now = new Date().toISOString();
    const docData = {
      name,
      price: Number.isFinite(price) ? price : 0,
      discount: Number.isFinite(discount) ? discount : 0,
      categoryId: String(body?.categoryId || '').trim(),
      categoryName: String(body?.categoryName || '').trim(),
      priority: Number.isFinite(priority) ? priority : 999,
      stock: Number.isFinite(stockVal) ? stockVal : 0,
      quantity: Number.isFinite(stockVal) ? stockVal : 0,
      description,
      details: description,
      imageUrl,
      image: imageUrl,
      createdAt: now,
      updatedAt: now,
    };

    const ref = await db.collection('products').add(docData);
    return NextResponse.json({
      success: true,
      id: ref.id,
      data: { id: ref.id, ...docData },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create product.' },
      { status: 500 }
    );
  }
}