import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

function normalizeImageUrl(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (val.startsWith('data:image/') || /^https?:\/\//i.test(val) || val.startsWith('/')) {
    return val;
  }
  return '';
}

export async function PUT(request, context) {
  try {
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { success: false, message: 'Database connection is not configured.' },
        { status: 500 }
      );
    }

    const params = await context.params;
    const id = String(params?.id || '').trim();
    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Product ID is required.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const updatePayload = { ...body };
    delete updatePayload.id;

    if ('name' in updatePayload) {
      updatePayload.name = String(updatePayload.name || '').trim();
    }
    if ('price' in updatePayload) {
      const p = Number(updatePayload.price ?? 0);
      updatePayload.price = Number.isFinite(p) ? p : 0;
    }
    if ('discount' in updatePayload) {
      const d = Number(updatePayload.discount ?? 0);
      updatePayload.discount = Number.isFinite(d) ? d : 0;
    }
    if ('priority' in updatePayload) {
      const pr = Number(updatePayload.priority ?? 999);
      updatePayload.priority = Number.isFinite(pr) ? pr : 999;
    }
    if ('stock' in updatePayload || 'quantity' in updatePayload) {
      const stockNum = Number(updatePayload.stock ?? updatePayload.quantity ?? 0);
      const safeStock = Number.isFinite(stockNum) ? stockNum : 0;
      updatePayload.stock = safeStock;
      updatePayload.quantity = safeStock;
    }
    if ('description' in updatePayload || 'details' in updatePayload) {
      const textDesc = String(updatePayload.description ?? updatePayload.details ?? '').trim();
      updatePayload.description = textDesc;
      updatePayload.details = textDesc;
    }
    if ('imageUrl' in updatePayload || 'image' in updatePayload) {
      const cleanImg = normalizeImageUrl(updatePayload.imageUrl ?? updatePayload.image ?? '');
      updatePayload.imageUrl = cleanImg;
      updatePayload.image = cleanImg;
    }

    updatePayload.updatedAt = new Date().toISOString();

    await db.collection('products').doc(id).set(updatePayload, { merge: true });
    return NextResponse.json({
      success: true,
      data: { id, ...updatePayload },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to update product.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request, context) {
  try {
    const db = getAdminDb();
    if (!db) {
      return NextResponse.json(
        { success: false, message: 'Database connection is not configured.' },
        { status: 500 }
      );
    }

    const params = await context.params;
    const id = String(params?.id || '').trim();
    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Product ID is required.' },
        { status: 400 }
      );
    }

    await db.collection('products').doc(id).delete();
    return NextResponse.json({ success: true, id });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to delete product.' },
      { status: 500 }
    );
  }
}