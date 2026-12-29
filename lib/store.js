import { put, head, del, BlobNotFoundError } from '@vercel/blob';

const PAGE = 'site/page.html';
const options = { access: 'public', contentType: 'text/html; charset=utf-8' };

// Devuelve la página publicada, o null si nunca se ha editado.
export async function readPage() {
  let info;
  try {
    info = await head(PAGE);
  } catch (e) {
    if (e instanceof BlobNotFoundError) return null;
    throw e;
  }
  const r = await fetch(info.url + '?v=' + new Date(info.uploadedAt).getTime());
  if (!r.ok) throw new Error('No se pudo leer la página (' + r.status + ')');
  return r.text();
}

export async function writePage(html) {
  // Copia de respaldo de cada publicación
  await put('backup/page-' + Date.now() + '.html', html, options);
  await put(PAGE, html, { ...options, allowOverwrite: true, addRandomSuffix: false, cacheControlMaxAge: 60 });
}

export async function resetPage() {
  try {
    const info = await head(PAGE);
    await del(info.url);
  } catch (e) {
    if (!(e instanceof BlobNotFoundError)) throw e;
  }
}
