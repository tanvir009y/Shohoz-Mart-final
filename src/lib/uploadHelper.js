import { supabase } from './supabase';

const BUCKET = process.env.SUPABASE_BUCKET_NAME || 'shohoz-mart';

export async function uploadImageToSupabase(file, folder) {
  if (!file || typeof file === 'string') return file || '';

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const rawExt = file.name?.split('.').pop()?.toLowerCase() || 'jpg';
  const safeExt = rawExt.replace(/[^a-z0-9]/g, '') || 'jpg';
  const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${safeExt}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, buffer, {
      contentType: file.type || `image/${safeExt}`,
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(`Supabase Upload Error: ${error.message}`);
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
}

export async function deleteImageFromSupabase(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return;
  try {
    const marker = `/public/${BUCKET}/`;
    const idx = imageUrl.indexOf(marker);
    if (idx !== -1) {
      const storagePath = decodeURIComponent(imageUrl.slice(idx + marker.length).split('?')[0]);
      if (storagePath) {
        await supabase.storage.from(BUCKET).remove([storagePath]);
      }
    }
  } catch (err) {
    console.error('Failed to delete old image from Supabase:', err);
  }
}