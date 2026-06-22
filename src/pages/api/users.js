import { openDB } from '../../lib/db.js';
import { verifyToken } from '../../lib/auth.js';

export default async function handler(req, res) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    res.status(401).json({ message: 'Missing token' });
    return;
  }

  try {
    const user = verifyToken(token);
    const db = await openDB();

    if (user.role !== 'admin') {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }

    const { data: users, error: usersError } = await db
      .from('users')
      .select('id, email, role, name, photo_url, created_at');

    const { data: alignments, error: alignmentsError } = await db
      .from('alignments')
      .select('id, user_id, type, score, created_at')
      .order('created_at', { ascending: false })
      .limit(50);

    if (usersError || alignmentsError) {
      res.status(500).json({ message: 'Failed to load admin data' });
      return;
    }

    const userMap = Object.fromEntries(users.map((u) => [u.id, u.email]));
    const mergedAlignments = alignments.map((item) => ({
      ...item,
      user_email: userMap[item.user_id] || item.user_id,
    }));

    res.status(200).json({ users, alignments: mergedAlignments });
  } catch {
    res.status(401).json({ message: 'Invalid token' });
  }
}
