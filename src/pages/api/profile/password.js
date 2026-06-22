import { openDB } from '../../../lib/db.js';
import { verifyToken, comparePassword, hashPassword } from '../../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    res.status(401).json({ message: 'Missing token' });
    return;
  }

  try {
    const user = verifyToken(token);
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      res.status(400).json({ message: 'Both passwords are required' });
      return;
    }

    const db = await openDB();
    const { data: dbUser, error: userError } = await db
      .from('users')
      .select('password')
      .eq('id', user.userId)
      .single();

    if (userError || !dbUser) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    const valid = await comparePassword(currentPassword, dbUser.password);
    if (!valid) {
      res.status(401).json({ message: 'Current password is incorrect' });
      return;
    }

    const hashed = await hashPassword(newPassword);
    const { error: updateError } = await db
      .from('users')
      .update({ password: hashed })
      .eq('id', user.userId);

    if (updateError) {
      res.status(500).json({ message: 'Failed to update password' });
      return;
    }

    await db.from('activities').insert([
      { user_id: user.userId, action: 'change_password', detail: {} },
    ]);

    res.status(200).json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
}
