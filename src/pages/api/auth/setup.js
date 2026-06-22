import { openDB } from '../../../lib/db.js';
import { hashPassword } from '../../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  const { adminEmail, adminPassword } = req.body;
  if (!adminEmail || !adminPassword) {
    res.status(400).json({ message: 'Admin email and password are required' });
    return;
  }

  try {
    const db = await openDB();
    const hashed = await hashPassword(adminPassword);

    const { error } = await db.from('users').upsert(
      { email: adminEmail, password: hashed, role: 'admin' },
      { onConflict: 'email' }
    );

    if (error) {
      console.error('Admin setup Supabase error:', error);
      res.status(500).json({ message: error.message || 'Admin setup failed' });
      return;
    }

    res.status(200).json({ message: 'Admin setup completed' });
  } catch (error) {
    console.error('Admin setup error:', error);
    res.status(500).json({ message: error.message || 'Admin setup failed' });
  }
}
