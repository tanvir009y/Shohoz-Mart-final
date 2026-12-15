import { createClient } from '@supabase/supabase-js';

let cachedClient = null;

function getSupabaseClient() {
  if (cachedClient) return cachedClient;

  const rawUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    '';
  const url = String(rawUrl).replace(/^["']|["']$/g, '').trim();

  const rawKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';
  const key = String(rawKey).replace(/^["']|["']$/g, '').trim();

  if (!/^https?:\/\//i.test(url) || !key) {
    return null;
  }

  cachedClient = createClient(url, key);
  return cachedClient;
}

function resolveContentTypeAndExt(fileOrBuffer, fileName) {
  const mime = typeof fileOrBuffer?.type === 'string' && fileOrBuffer.type.startsWith('image/')
    ? fileOrBuffer.type
    : '';

  const extFromName = (String(fileName || '').match(/\.(jpe?g|png|webp|gif|avif)$/i)?.[1] || '').toLowerCase();
  if (extFromName) {
    const normExt = extFromName === 'jpg' ? 'jpeg' : extFromName;
    return {
      ext: extFromName === 'jpeg' ? 'jpg' : extFromName,
      contentType: mime || `image/${normExt}`,
    };
  }

  if (mime) {
    const sub = mime.split('/')[1]?.toLowerCase() || 'jpeg';
    return {
      ext: sub === 'jpeg' ? 'jpg' : sub,
      contentType: mime,
    };
  }

  return { ext: 'jpg', contentType: 'image/jpeg' };
}

export async function uploadImageToSupabase(fileOrBuffer, folder = 'banners', fileName = null) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase URL or API key is missing.');
  }

  const bucket = String(
    process.env.SUPABASE_BUCKET_NAME ||
    process.env.SUPABASE_BUCKET ||
    'shohoz-mart'
  ).replace(/^["']|["']$/g, '').trim();

  const { ext, contentType } = resolveContentTypeAndExt(fileOrBuffer, fileName);
  const safeName = fileName
    ? fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filePath = folder ? `${folder}/${safeName}` : safeName;

  const { error } = await supabase.storage.from(bucket).upload(filePath, fileOrBuffer, {
    upsert: true,
    contentType,
  });

  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return data?.publicUrl || '';
}

export async function deleteImageFromSupabase(filePathOrUrl) {
  const supabase = getSupabaseClient();
  if (!supabase || !filePathOrUrl) return false;

  const bucket = String(
    process.env.SUPABASE_BUCKET_NAME ||
    process.env.SUPABASE_BUCKET ||
    'shohoz-mart'
  ).replace(/^["']|["']$/g, '').trim();

  let objectPath = filePathOrUrl;
  if (filePathOrUrl.startsWith('http')) {
    const marker = `/public/${bucket}/`;
    const idx = filePathOrUrl.indexOf(marker);
    if (idx === -1) return false;
    objectPath = decodeURIComponent(filePathOrUrl.slice(idx + marker.length));
  }

  const { error } = await supabase.storage.from(bucket).remove([objectPath]);
  return !error;
}