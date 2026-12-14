import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';

export async function PUT(req, { params }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const docRef = db.collection('areas').doc(id);

    const updatedData = {
      ...(body.areaName !== undefined && { areaName: body.areaName }),
      ...(body.deliveryCharge !== undefined && { deliveryCharge: Number(body.deliveryCharge) }),
      updatedAt: new Date().toISOString(),
    };

    await docRef.update(updatedData);
    return NextResponse.json({ success: true, data: { id, ...updatedData } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const { id } = await params;
    await db.collection('areas').doc(id).delete();
    return NextResponse.json({ success: true, message: 'Area deleted' });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}