import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import styles from '../styles/Home.module.css';

export default function Home() {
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

  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <h1 className={styles.title}>DNA Alignment Platform</h1>
        <p className={styles.description}>Сравнение генетических последовательностей онлайн.</p>
        <div className={styles.actions}>
          <Link className={styles.button} href="/login">Войти</Link>
          <Link className={styles.buttonSecondary} href="/register">Регистрация</Link>
        </div>
      </div>
    </main>
  );
}
