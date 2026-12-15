import { NextResponse } from 'next/server';
import { uploadImageToSupabase } from '@/lib/uploadHelper';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') || formData.get('image');
    const rawFolder = String(formData.get('folder') || 'uploads').replace(/[^a-zA-Z0-9_-]/g, '');
    const folder = rawFolder || 'uploads';

    if (!file || typeof file === 'string') {
      return NextResponse.json(
        { success: false, error: 'Please select an image file from device.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    buffer.type = file.type || 'image/jpeg';

    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${String(file.name || 'image.jpg').replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase()}`;
    const publicUrl = await uploadImageToSupabase(buffer, folder, safeName);

    if (!publicUrl) {
      return NextResponse.json(
        { success: false, error: 'Failed to get public image URL from Supabase.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      imageUrl: publicUrl,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Image upload failed.' },
      { status: 500 }
    );
  }
}