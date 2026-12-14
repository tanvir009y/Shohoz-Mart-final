import { createClient } from '@supabase/supabase-js';

let supabaseInstance = null;

function getSupabaseClient() {
  if (supabaseInstance) {
    return supabaseInstance;
  }

  const supabaseUrl = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  ).trim();

  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!supabaseUrl || !supabaseKey) {
    return null;
  }

  supabaseInstance = createClient(supabaseUrl, supabaseKey);
  return supabaseInstance;
}

export async function uploadImageToSupabase(fileOrBuffer, folder = 'banners', fileName = null) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase URL or API key is missing in environment variables.');
  }

  const bucket = process.env.SUPABASE_BUCKET || 'images';
  const safeName = fileName || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const filePath = folder ? `${folder}/${safeName}` : safeName;

  const { error } = await supabase.storage.from(bucket).upload(filePath, fileOrBuffer, {
    upsert: true,
    contentType: fileOrBuffer?.type || 'image/jpeg',
  });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return data?.publicUrl || '';
}

export async function deleteImageFromSupabase(filePathOrUrl) {
  const supabase = getSupabaseClient();
  if (!supabase || !filePathOrUrl) {
    return false;
  }

  const bucket = process.env.SUPABASE_BUCKET || 'images';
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