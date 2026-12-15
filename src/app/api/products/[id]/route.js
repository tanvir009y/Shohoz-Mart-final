import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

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

    if ('price' in updatePayload) updatePayload.price = Number(updatePayload.price ?? 0);
    if ('discount' in updatePayload) updatePayload.discount = Number(updatePayload.discount ?? 0);
    if ('priority' in updatePayload) updatePayload.priority = Number(updatePayload.priority ?? 999);
    if ('stock' in updatePayload || 'quantity' in updatePayload) {
      const stockNum = Number(updatePayload.stock ?? updatePayload.quantity ?? 0);
      updatePayload.stock = Number.isFinite(stockNum) ? stockNum : 0;
      updatePayload.quantity = Number.isFinite(stockNum) ? stockNum : 0;
    }
    if ('description' in updatePayload) {
      updatePayload.details = String(updatePayload.description || '');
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