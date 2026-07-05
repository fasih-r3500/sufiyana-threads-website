const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const bucket = 'product-images';

export function getImageUrl(path?: string | null) {
  if (!path) return '/suit.png';
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
}
