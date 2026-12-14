import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';
import { uploadImageToSupabase, deleteImageFromSupabase } from '@/lib/uploadHelper';

export async function PUT(req, { params }) {
  try {
    const { id } = await params;
    const formData = await req.formData();
    const docRef = db.collection('products').doc(id);
    const existingDoc = await docRef.get();

    if (!existingDoc.exists) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }

    const existingData = existingDoc.data();
    let imageUrl = existingData.imageUrl;

    const imageFile = formData.get('image');
    if (imageFile && typeof imageFile !== 'string') {
      await deleteImageFromSupabase(existingData.imageUrl);
      imageUrl = await uploadImageToSupabase(imageFile, 'products');
    }

    const updatedData = {
      name: formData.get('name') ?? existingData.name,
      categoryId: formData.get('categoryId') ?? existingData.categoryId,
      categoryName: formData.get('categoryName') ?? existingData.categoryName,
      price: formData.has('price') ? Number(formData.get('price')) : existingData.price,
      discount: formData.has('discount') ? Number(formData.get('discount')) : existingData.discount,
      stock: formData.has('stock') ? Number(formData.get('stock')) : existingData.stock,
      priority: formData.has('priority') ? Number(formData.get('priority')) : existingData.priority,
      details: formData.get('details') ?? existingData.details,
      imageUrl,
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
    const docRef = db.collection('products').doc(id);
    const doc = await docRef.get();

    if (doc.exists) {
      await deleteImageFromSupabase(doc.data().imageUrl);
      await docRef.delete();
    }

    return NextResponse.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}