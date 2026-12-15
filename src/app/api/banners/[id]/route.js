export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { uploadImageToSupabase, deleteImageFromSupabase } from '@/lib/uploadHelper';

async function parseBody(req) {
  const ct = (req.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('multipart/form-data') || ct.includes('application/x-www-form-urlencoded')) {
    const fd = await req.formData();
    const obj = {};
    for (const [k, v] of fd.entries()) {
      obj[k] = v;
    }
    return { isFormData: true, data: obj };
  }
  const text = await req.text();
  if (!text || !text.trim()) return { isFormData: false, data: {} };
  return { isFormData: false, data: JSON.parse(text) };
}

export async function PUT(req, { params }) {
  try {
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }

    const { id } = await params;
    const { isFormData, data: body } = await parseBody(req);
    const docRef = db.collection('banners').doc(id);
    const existingDoc = await docRef.get();

    if (!existingDoc.exists) {
      return NextResponse.json({ success: false, error: 'Banner not found' }, { status: 404 });
    }

    const existingData = existingDoc.data() || {};
    let imageUrl = existingData.imageUrl ?? existingData.image ?? '';

    if (isFormData && body.image && typeof body.image !== 'string') {
      await deleteImageFromSupabase(existingData.imageUrl);
      imageUrl = await uploadImageToSupabase(body.image, 'banners');
    } else if (body.imageUrl !== undefined || body.image !== undefined) {
      imageUrl = String(body.imageUrl ?? body.image ?? '').trim();
    }

    const rawLink = body.link ?? body.clickLink;
    const finalLink =
      rawLink !== undefined
        ? String(rawLink).trim() || '/'
        : (existingData.link || existingData.clickLink || '/');

    const priorityRaw = body.priority !== undefined ? Number(body.priority) : Number(existingData.priority ?? 999);

    const updatedData = {
      title: body.title !== undefined ? String(body.title).trim() : existingData.title,
      link: finalLink,
      clickLink: finalLink,
      priority: Number.isFinite(priorityRaw) ? priorityRaw : 999,
      imageUrl,
      image: imageUrl,
      updatedAt: new Date().toISOString(),
    };

    await docRef.set(updatedData, { merge: true });
    return NextResponse.json({ success: true, data: { id, ...existingData, ...updatedData } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to update banner' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }

    const { id } = await params;
    const docRef = db.collection('banners').doc(id);
    const doc = await docRef.get();

    if (doc.exists) {
      const data = doc.data() || {};
      if (data.imageUrl) {
        await deleteImageFromSupabase(data.imageUrl);
      }
      await docRef.delete();
    }

    return NextResponse.json({ success: true, message: 'Banner deleted' });
  } catch (error) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to delete banner' }, { status: 500 });
  }
}