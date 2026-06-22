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
    if (user.role !== 'admin') {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }

    const db = await openDB();
    const [{ data: activities, error: activitiesError }, { data: users, error: usersError }] = await Promise.all([
      db.from('activities').select('id, user_id, action, detail, created_at').order('created_at', { ascending: false }).limit(100),
      db.from('users').select('id, email'),
    ]);

    if (activitiesError || usersError) {
      res.status(500).json({ message: 'Failed to load activities' });
      return;
    }

    const userMap = Object.fromEntries(users.map((u) => [u.id, u.email]));
    const result = activities.map((item) => ({
      ...item,
      email: userMap[item.user_id] || null,
    }));

    res.status(200).json({ activities: result });
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
}
