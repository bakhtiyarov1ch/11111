import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from '../styles/Panel.module.css';

export default function Dashboard() {
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    async function loadUser() {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dnaToken') : null;
      if (!token) {
        window.location.href = '/login';
        return;
      }
      const response = await fetch('/api/profile', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        localStorage.removeItem('dnaToken');
        localStorage.removeItem('dnaUser');
        window.location.href = '/login';
        return;
      }
      const profile = await response.json();
      setUserData(profile);
      localStorage.setItem('dnaUser', JSON.stringify(profile));
    }

    loadUser();
  }, []);

  function handleLogout() {
    localStorage.removeItem('dnaToken');
    localStorage.removeItem('dnaUser');
    window.location.href = '/login';
  }

  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div>
            <h1>Панель управления</h1>
            <p>Добро пожаловать в платформу сравнения ДНК.</p>
          </div>
          <button className={styles.logout} onClick={handleLogout}>Выйти</button>
        </div>

        <div className={styles.grid}>
          <Link className={styles.box} href="/alignment">
            <h2>Сравнить последовательности</h2>
            <p>Используйте алгоритмы выравнивания для анализа ДНК.</p>
          </Link>
          {userData?.role === 'admin' && (
            <Link className={styles.box} href="/admin">
              <h2>Админ-панель</h2>
              <p>Управление пользователями и история выравниваний.</p>
            </Link>
          )}
          <div className={styles.boxStatic}>
            <h2>Доступность</h2>
            <p>Платформа работает в браузере на любом устройстве.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
