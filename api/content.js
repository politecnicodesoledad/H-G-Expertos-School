import { authorized } from '../lib/auth.js';
import { conEstilos } from '../lib/estilos.js';
import { readPage, writePage, resetPage } from '../lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!authorized(req)) return res.status(401).json({ error: 'Sesión vencida. Entra de nuevo.' });
  try {
    if (req.method === 'GET') return res.status(200).json({ html: conEstilos(await readPage()) });
    if (req.method === 'POST') {
      const html = req.body?.html;
      if (typeof html !== 'string' || !html.includes('</body>')) return res.status(400).json({ error: 'Contenido no válido' });
      await writePage(html);
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      await resetPage();
      return res.status(200).json({ ok: true });
    }
    res.status(405).json({ error: 'Método no permitido' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error de almacenamiento. Revisa que el Blob Store esté conectado en Vercel.' });
  }
}
