import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import styles from '../styles/Auth.module.css';

export default function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('dnaToken');
    if (!token) return;

    let cancelled = false;
    async function validateToken() {
      try {
        const response = await fetch('/api/profile', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          localStorage.removeItem('dnaToken');
          localStorage.removeItem('dnaUser');
          return;
        }
        if (!cancelled) {
          router.replace('/dashboard');
        }
      } catch {
        localStorage.removeItem('dnaToken');
        localStorage.removeItem('dnaUser');
      }
    }

    validateToken();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        let payload = { message: 'Ошибка регистрации' };
        try {
          payload = await response.json();
        } catch {}
        setError(payload.message || 'Ошибка регистрации');
        setLoading(false);
        return;
      }

      const data = await response.json();
      if (!data.token) {
        setError('Сервер не вернул токен авторизации');
        setLoading(false);
        return;
      }

      localStorage.setItem('dnaToken', data.token);

      try {
        const profileRes = await fetch('/api/profile', {
          headers: { Authorization: `Bearer ${data.token}` },
        });
        if (profileRes.ok) {
          const profile = await profileRes.json();
          localStorage.setItem('dnaUser', JSON.stringify(profile));
        } else {
          localStorage.setItem('dnaUser', JSON.stringify({ email }));
        }
      } catch {
        localStorage.setItem('dnaUser', JSON.stringify({ email }));
      }

      router.push('/dashboard');
    } catch (err) {
      console.error('Register fetch error:', err);
      setError('Ошибка сети. Проверьте подключение и настройки сервера.');
      setLoading(false);
    }
  }

  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <h1 className={styles.title}>Регистрация</h1>
        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.label}>Почта</label>
          <input className={styles.input} value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
          <label className={styles.label}>Пароль</label>
          <input className={styles.input} value={password} onChange={(e) => setPassword(e.target.value)} type="password" required />
          <button className={styles.button} type="submit" disabled={loading}>
            {loading ? 'Регистрация...' : 'Создать аккаунт'}
          </button>
          {error && <p className={styles.error}>{error}</p>}
        </form>
      </div>
    </main>
  );
}
