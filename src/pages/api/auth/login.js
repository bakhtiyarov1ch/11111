import { openDB } from '../../../lib/db.js';
import { comparePassword, signToken } from '../../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ message: 'Email and password are required' });
    return;
  }

  let db;
  try {
    db = await openDB();
  } catch (error) {
    console.error('Login DB error:', error);
    res.status(500).json({
      message: error.message || 'Login failed: database connection error',
    });
    return;
  }

  try {
    const { data: user, error } = await db
      .from('users')
      .select('id, email, password, role')
      .eq('email', email)
      .single();

    if (error || !user) {
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    const match = await comparePassword(password, user.password);
    if (!match) {
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    const token = signToken({ userId: user.id, email: user.email, role: user.role });
    res.status(200).json({ token });
  } catch (error) {
    console.error('Login unexpected error:', error);
    res.status(500).json({ message: 'Login failed: unexpected error' });
  }
}
