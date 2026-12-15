export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAdminRtdb } from '@/lib/firebaseAdmin';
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
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: false, error: 'Realtime Database not configured' }, { status: 500 });
    }

    const { id } = await params;
    const { isFormData, data: body } = await parseBody(req);
    const itemRef = rtdb.ref(`categories/${id}`);
    const existingSnap = await itemRef.get();

    if (!existingSnap.exists()) {
      return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });
    }

    const existingData = existingSnap.val() || {};
    let imageUrl = existingData.imageUrl ?? existingData.image ?? '';

    if (isFormData && body.image && typeof body.image !== 'string') {
      await deleteImageFromSupabase(existingData.imageUrl);
      imageUrl = await uploadImageToSupabase(body.image, 'categories');
    } else if (body.imageUrl !== undefined || body.image !== undefined) {
      imageUrl = String(body.imageUrl ?? body.image ?? '').trim();
    }

    const discountRaw = body.discount !== undefined ? Number(body.discount) : Number(existingData.discount ?? 0);
    const priorityRaw = body.priority !== undefined ? Number(body.priority) : Number(existingData.priority ?? 999);

    const updatedData = {
      name: body.name !== undefined ? String(body.name).trim() : existingData.name,
      discount: Number.isFinite(discountRaw) ? discountRaw : 0,
      priority: Number.isFinite(priorityRaw) ? priorityRaw : 999,
      imageUrl,
      image: imageUrl,
      updatedAt: new Date().toISOString(),
    };

    await itemRef.update(updatedData);
    return NextResponse.json({ success: true, data: { id, ...existingData, ...updatedData } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: false, error: 'Realtime Database not configured' }, { status: 500 });
    }

    const { id } = await params;
    const itemRef = rtdb.ref(`categories/${id}`);
    const snap = await itemRef.get();

    if (snap.exists()) {
      const data = snap.val() || {};
      if (data.imageUrl) {
        await deleteImageFromSupabase(data.imageUrl);
      }
      await itemRef.remove();
    }

    return NextResponse.json({ success: true, message: 'Category deleted' });
  } catch (error) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to delete category' }, { status: 500 });
  }
}