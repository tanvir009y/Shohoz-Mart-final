export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAdminRtdb } from '@/lib/firebaseAdmin';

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
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: true, data: [] });
    }
    const snap = await rtdb.ref('banners').get();
    const val = snap.val();
    const list = val && typeof val === 'object'
      ? Object.entries(val).map(([id, item]) => ({ id, ...(item || {}) }))
      : [];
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
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json(
        { success: false, error: 'Realtime Database connection is not configured.' },
        { status: 500 }
      );
    }

    const body = await parseIncomingBody(request);
    const title = String(body?.title || body?.name || '').trim();
    const rawLink = String(body?.link || body?.clickLink || '/').trim() || '/';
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
      link: rawLink,
      clickLink: rawLink,
      priority: Number.isFinite(priority) ? priority : 999,
      imageUrl,
      image: imageUrl,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const newRef = rtdb.ref('banners').push();
    await newRef.set(docData);

    return NextResponse.json({
      success: true,
      id: newRef.key,
      data: { id: newRef.key, ...docData },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create banner.' },
      { status: 500 }
    );
  }
}