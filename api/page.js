import fs from 'node:fs';
import path from 'node:path';
import { readPage } from '../lib/store.js';
import { conEstilos } from '../lib/estilos.js';

export default async function handler(req, res) {
  let html = null;
  let cache = 'public, max-age=0, s-maxage=30, stale-while-revalidate=30';
  try {
    html = await readPage();
  } catch (e) {
    console.error(e);
    cache = 'no-store';
  }
  if (!html) html = fs.readFileSync(path.join(process.cwd(), 'base.html'), 'utf8');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.status(200).send(conEstilos(html));
}
