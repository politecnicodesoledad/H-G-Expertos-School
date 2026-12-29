import { handleUpload } from '@vercel/blob/client';
import { validToken } from '../lib/auth.js';

export default async function handler(req, res) {
  try {
    const result = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!validToken(clientPayload)) throw new Error('No autorizado');
        return {
          allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'],
          maximumSizeInBytes: 50 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    res.status(200).json(result);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
}
