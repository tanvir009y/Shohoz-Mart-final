import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';
import { uploadImageToSupabase, deleteImageFromSupabase } from '@/lib/uploadHelper';

export async function PUT(req, { params }) {
  try {
    const { id } = await params;
    const formData = await req.formData();
    const docRef = db.collection('categories').doc(id);
    const existingDoc = await docRef.get();

    if (!existingDoc.exists) {
      return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });
    }

    const existingData = existingDoc.data();
    let imageUrl = existingData.imageUrl;

    const imageFile = formData.get('image');
    if (imageFile && typeof imageFile !== 'string') {
      await deleteImageFromSupabase(existingData.imageUrl);
      imageUrl = await uploadImageToSupabase(imageFile, 'categories');
    }

    const updatedData = {
      name: formData.get('name') ?? existingData.name,
      discount: formData.has('discount') ? Number(formData.get('discount')) : existingData.discount,
      priority: formData.has('priority') ? Number(formData.get('priority')) : existingData.priority,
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
    const docRef = db.collection('categories').doc(id);
    const doc = await docRef.get();

    if (doc.exists) {
      await deleteImageFromSupabase(doc.data().imageUrl);
      await docRef.delete();
    }

    return NextResponse.json({ success: true, message: 'Category deleted' });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}