import { NextResponse } from 'next/server';
import { uploadImageToSupabase } from '@/lib/uploadHelper';

export const runtime = 'nodejs';

function getSupabaseEnv() {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '')
    .replace(/^["']|["']$/g, '')
    .trim();
  const key = String(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      ''
  )
    .replace(/^["']|["']$/g, '')
    .trim();
  const bucket = String(
    process.env.SUPABASE_BUCKET_NAME ||
      process.env.SUPABASE_BUCKET ||
      'shohoz-mart'
  )
    .replace(/^["']|["']$/g, '')
    .trim();

  return { url, key, bucket, configured: /^https?:\/\//i.test(url) && Boolean(key) };
}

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
    const mimeType = file.type || 'image/jpeg';
    buffer.type = mimeType;

    const cleanOriginal = String(file.name || 'image.jpg')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .toLowerCase();
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${cleanOriginal}`;

    const env = getSupabaseEnv();

    if (env.configured) {
      const publicUrl = await uploadImageToSupabase(buffer, folder, safeName);
      if (!publicUrl) {
        return NextResponse.json(
          {
            success: false,
            error: `Supabase upload succeeded without public URL (bucket: ${env.bucket}).`,
          },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        url: publicUrl,
        imageUrl: publicUrl,
        storage: 'supabase',
        bucket: env.bucket,
      });
    }

    const dataUrl = `data:${mimeType};base64,${buffer.toString('base64')}`;
    return NextResponse.json({
      success: true,
      url: dataUrl,
      imageUrl: dataUrl,
      storage: 'inline-fallback',
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Image upload failed.',
      },
      { status: 500 }
    );
  }
}