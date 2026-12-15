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

export async function GET() {
  try {
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ success: true, data: [] });
    }
    const snap = await db.collection('banners').get();
    const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ success: true, data: list });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch banners', data: [] },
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
    const title = String(body?.title || body?.name || '').trim();
    const link = String(body?.link || '/').trim() || '/';
    const priority = Number(body?.priority ?? 999);
    const imageUrl = String(body?.imageUrl ?? body?.image ?? '').trim();

    if (!title && !imageUrl) {
      return NextResponse.json(
        { success: false, error: 'Banner title or image is required.' },
        { status: 400 }
      );
    }

    const docData = {
      title: title || 'Banner',
      link,
      priority: Number.isFinite(priority) ? priority : 999,
      imageUrl,
      image: imageUrl,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const ref = await db.collection('banners').add(docData);
    return NextResponse.json({
      success: true,
      id: ref.id,
      data: { id: ref.id, ...docData },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create banner.' },
      { status: 500 }
    );
  }
}