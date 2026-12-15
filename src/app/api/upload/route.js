import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { uploadImageToSupabase } from '@/lib/uploadHelper';

export const runtime = 'nodejs';

function hasSupabaseConfig() {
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
  return /^https?:\/\//i.test(url) && Boolean(key);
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
    buffer.type = file.type || 'image/jpeg';

    const cleanOriginal = String(file.name || 'image.jpg')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .toLowerCase();
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${cleanOriginal}`;

    if (hasSupabaseConfig()) {
      try {
        const publicUrl = await uploadImageToSupabase(buffer, folder, safeName);
        if (publicUrl) {
          return NextResponse.json({
            success: true,
            url: publicUrl,
            imageUrl: publicUrl,
          });
        }
      } catch {
        // Fallback to local public/uploads directory below
      }
    }

    const uploadFolderPath = path.join(process.cwd(), 'public', 'uploads', folder);
    await mkdir(uploadFolderPath, { recursive: true });
    const fullFilePath = path.join(uploadFolderPath, safeName);
    await writeFile(fullFilePath, buffer);

    const localUrl = `/uploads/${folder}/${safeName}`;
    return NextResponse.json({
      success: true,
      url: localUrl,
      imageUrl: localUrl,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Image upload failed.' },
      { status: 500 }
    );
  }
}