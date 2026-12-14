import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';
import { uploadImageToSupabase } from '@/lib/uploadHelper';

export async function GET() {
  try {
    const snapshot = await db.collection('categories').orderBy('priority', 'asc').get();
    const categories = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ success: true, data: categories });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const formData = await req.formData();
    const imageFile = formData.get('image');
    const imageUrl = await uploadImageToSupabase(imageFile, 'categories');

    const newCategory = {
      name: formData.get('name'),
      discount: Number(formData.get('discount')) || 0,
      priority: Number(formData.get('priority')) || 999,
      imageUrl: imageUrl || '',
      createdAt: new Date().toISOString(),
    };

    const docRef = await db.collection('categories').add(newCategory);
    return NextResponse.json({ success: true, id: docRef.id, data: newCategory }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
