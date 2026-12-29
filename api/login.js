import { configured, checkPassword, createToken } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (!configured()) return res.status(500).json({ error: 'Falta la variable ADMIN_PASSWORD en Vercel.' });
  if (!checkPassword(req.body?.password || '')) {
    await new Promise((r) => setTimeout(r, 1500)); // frena intentos repetidos
    return res.status(401).json({ error: 'Contraseña incorrecta' });
  }
  res.status(200).json({ token: createToken() });
}
