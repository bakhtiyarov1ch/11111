import { openDB } from '../../../lib/db.js';
import { hashPassword, signToken } from '../../../lib/auth.js';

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
    console.error('Register DB error:', error);
    res.status(500).json({
      message: error.message || 'Registration failed: database connection error',
    });
    return;
  }

  let hashed;
  try {
    hashed = await hashPassword(password);
  } catch (error) {
    console.error('Register hash error:', error);
    res.status(500).json({ message: 'Registration failed: internal error' });
    return;
  }

  try {
    const { data, error } = await db
      .from('users')
      .insert([{ email, password: hashed, role: 'user' }])
      .select('id')
      .single();

    if (error) {
      if (
        error.code === '23505' ||
        error.message?.toLowerCase().includes('unique') ||
        error.message?.toLowerCase().includes('duplicate') ||
        error.details?.toLowerCase().includes('already exists')
      ) {
        res.status(409).json({ message: 'Email already exists' });
        return;
      }

      console.error('Register Supabase error:', error);
      res.status(500).json({ message: error.message || 'Registration failed' });
      return;
    }

    if (!data || !data.id) {
      console.error('Register: no data returned after insert');
      res.status(500).json({ message: 'Registration failed: no user created' });
      return;
    }

    const token = signToken({ userId: data.id, email, role: 'user' });
    res.status(201).json({ token });
  } catch (error) {
    console.error('Register unexpected error:', error);
    res.status(500).json({ message: 'Registration failed: unexpected error' });
  }
}
