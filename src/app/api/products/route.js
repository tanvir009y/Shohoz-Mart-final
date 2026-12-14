import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';
import { uploadImageToSupabase } from '@/lib/uploadHelper';

export async function GET() {
  try {
    const snapshot = await db.collection('products').orderBy('priority', 'asc').get();
    const products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ success: true, data: products });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const formData = await req.formData();
    const imageFile = formData.get('image');
    const imageUrl = await uploadImageToSupabase(imageFile, 'products');

    const newProduct = {
      name: formData.get('name'),
      categoryId: formData.get('categoryId') || '',
      categoryName: formData.get('categoryName') || '',
      price: Number(formData.get('price')) || 0,
      discount: Number(formData.get('discount')) || 0,
      stock: Number(formData.get('stock')) || 0,
      priority: Number(formData.get('priority')) || 999,
      details: formData.get('details') || '',
      imageUrl: imageUrl || '',
      createdAt: new Date().toISOString(),
    };

    const docRef = await db.collection('products').add(newProduct);
    return NextResponse.json({ success: true, id: docRef.id, data: newProduct }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
