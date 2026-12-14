import { createClient } from '@supabase/supabase-js';

let cachedClient = null;

function resolveSupabaseConfig() {
  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  ).trim();

  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const isValidUrl = /^https?:\/\//i.test(url);
  return {
    url: isValidUrl ? url : '',
    key,
    ready: Boolean(isValidUrl && key),
  };
}

export function getSupabaseClient() {
  if (cachedClient) {
    return cachedClient;
  }

  const { url, key, ready } = resolveSupabaseConfig();
  if (!ready) {
    return null;
  }

  cachedClient = createClient(url, key);
  return cachedClient;
}

export const supabase = new Proxy(
  {},
  {
    get(_target, prop) {
      const client = getSupabaseClient();
      if (!client) {
        return () => {
          throw new Error('Supabase client is not configured in environment variables.');
        };
      }
      const value = Reflect.get(client, prop, client);
      return typeof value === 'function' ? value.bind(client) : value;
    },
  }
);

export async function uploadImageToSupabase(fileOrBuffer, folder = 'banners', fileName = null) {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase URL or API key is missing in environment variables.');
  }

  const bucket = (
    process.env.SUPABASE_BUCKET_NAME ||
    process.env.SUPABASE_BUCKET ||
    'shohoz-mart'
  ).trim();

  const safeName = fileName || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const filePath = folder ? `${folder}/${safeName}` : safeName;

  const { error } = await client.storage.from(bucket).upload(filePath, fileOrBuffer, {
    upsert: true,
    contentType: fileOrBuffer?.type || 'image/jpeg',
  });

  if (error) {
    throw error;
  }

  const { data } = client.storage.from(bucket).getPublicUrl(filePath);
  return data?.publicUrl || '';
}

export async function deleteImageFromSupabase(filePathOrUrl) {
  const client = getSupabaseClient();
  if (!client || !filePathOrUrl) {
    return false;
  }

  const bucket = (
    process.env.SUPABASE_BUCKET_NAME ||
    process.env.SUPABASE_BUCKET ||
    'shohoz-mart'
  ).trim();

  let objectPath = filePathOrUrl;
  if (filePathOrUrl.startsWith('http')) {
    const marker = `/public/${bucket}/`;
    const idx = filePathOrUrl.indexOf(marker);
    if (idx === -1) return false;
    objectPath = decodeURIComponent(filePathOrUrl.slice(idx + marker.length));
  }

  const { error } = await client.storage.from(bucket).remove([objectPath]);
  return !error;
}