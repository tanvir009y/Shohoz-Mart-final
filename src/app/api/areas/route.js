import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';

export async function GET() {
  try {
    const snapshot = await db.collection('areas').orderBy('areaName', 'asc').get();
    const areas = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ success: true, data: areas });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const newArea = {
      areaName: body.areaName,
      deliveryCharge: Number(body.deliveryCharge) || 0,
      createdAt: new Date().toISOString(),
    };

    const docRef = await db.collection('areas').add(newArea);
    return NextResponse.json({ success: true, id: docRef.id, data: newArea }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
