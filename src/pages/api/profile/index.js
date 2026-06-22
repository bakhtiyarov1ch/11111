import { openDB } from '../../../lib/db.js';
import { verifyToken } from '../../../lib/auth.js';

export default async function handler(req, res) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    res.status(401).json({ message: 'Missing token' });
    return;
  }

  try {
    const user = verifyToken(token);
    const db = await openDB();

    if (req.method === 'GET') {
      const { data: profile, error } = await db
        .from('users')
        .select('id, email, role, name, photo_url, created_at')
        .eq('id', user.userId)
        .single();

      if (error || !profile) {
        res.status(404).json({ message: 'Profile not found' });
        return;
      }

      res.status(200).json(profile);
      return;
    }

    if (req.method === 'PUT') {
      const { name, photoUrl } = req.body;
      await db
        .from('users')
        .update({ name: name || null, photo_url: photoUrl || null })
        .eq('id', user.userId);

      const { data: updated, error: updatedError } = await db
        .from('users')
        .select('id, email, role, name, photo_url, created_at')
        .eq('id', user.userId)
        .single();

      await db.from('activities').insert([
        {
          user_id: user.userId,
          action: 'update_profile',
          detail: { name, photoUrl },
        },
      ]);

      if (updatedError || !updated) {
        res.status(500).json({ message: 'Failed to refresh profile' });
        return;
      }

      res.status(200).json(updated);
      return;
    }

    res.status(405).json({ message: 'Method not allowed' });
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
}
