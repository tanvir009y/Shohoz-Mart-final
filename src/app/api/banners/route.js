export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';
import { uploadImageToSupabase } from '@/lib/uploadHelper';

export async function GET() {
  try {
    const snapshot = await db.collection('banners').orderBy('priority', 'asc').get();
    const banners = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ success: true, data: banners });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const formData = await req.formData();
    const imageFile = formData.get('image');
    const imageUrl = await uploadImageToSupabase(imageFile, 'banners');

    const newBanner = {
      title: formData.get('title') || '',
      clickLink: formData.get('clickLink') || '',
      priority: Number(formData.get('priority')) || 999,
      imageUrl: imageUrl || '',
      createdAt: new Date().toISOString(),
    };

    const docRef = await db.collection('banners').add(newBanner);
    return NextResponse.json({ success: true, id: docRef.id, data: newBanner }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
