import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import styles from '../styles/Profile.module.css';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [name, setName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('dnaToken');
    const stored = localStorage.getItem('dnaUser');
    if (!token) {
      router.push('/login');
      return;
    }
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setUser(parsed);
        setName(parsed.name || '');
        setPhotoUrl(parsed.photo_url || '');
      } catch (e) {
        localStorage.removeItem('dnaUser');
      }
    }
  }, [router]);

  useEffect(() => {
    async function fetchProfile() {
      const token = localStorage.getItem('dnaToken');
      if (!token) {
        router.push('/login');
        return;
      }

      const response = await fetch('/api/profile', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        localStorage.removeItem('dnaToken');
        localStorage.removeItem('dnaUser');
        router.push('/login');
        return;
      }

      const data = await response.json();
      setUser(data);
      setName(data.name || '');
      setPhotoUrl(data.photo_url || '');
      localStorage.setItem('dnaUser', JSON.stringify(data));
    }

    fetchProfile();
  }, [router]);

  async function handleSaveProfile(event) {
    event.preventDefault();
    setStatus('Сохраняю...');
    const token = localStorage.getItem('dnaToken');
    const response = await fetch('/api/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name, photoUrl }),
    });
    const data = await response.json();
    if (!response.ok) {
      setStatus(data.message || 'Ошибка сохранения профиля');
      return;
    }
    setStatus('Профиль обновлён');
    setUser(data);
    localStorage.setItem('dnaUser', JSON.stringify(data));
  }

  async function handleChangePassword(event) {
    event.preventDefault();
    setStatus('Обновляю пароль...');
    const token = localStorage.getItem('dnaToken');
    const response = await fetch('/api/profile/password', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await response.json();
    if (!response.ok) {
      setStatus(data.message || 'Ошибка смены пароля');
      return;
    }
    setStatus('Пароль успешно изменён');
    setCurrentPassword('');
    setNewPassword('');
  }

  async function handleLogout() {
    localStorage.removeItem('dnaToken');
    localStorage.removeItem('dnaUser');
    router.push('/login');
  }

  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div>
            <h1>Профиль пользователя</h1>
            <p>Редактирование данных, пароля и фото профиля.</p>
          </div>
          <button className={styles.logout} onClick={handleLogout}>Выйти</button>
        </div>

        {user ? (
          <div className={styles.profileGrid}>
            <section className={styles.profileCard}>
              <h2>Ваши данные</h2>
              <div className={styles.profileRow}>
                <span className={styles.label}>Email</span>
                <span>{user.email}</span>
              </div>
              <div className={styles.profileRow}>
                <span className={styles.label}>Роль</span>
                <span>{user.role}</span>
              </div>
              <div className={styles.profileRow}>
                <span className={styles.label}>Имя</span>
                <span>{user.name || 'Не задано'}</span>
              </div>
              <div className={styles.profileRow}>
                <span className={styles.label}>Фото</span>
                {user.photo_url ? (
                  <div className={styles.avatarWrapper}>
                    <img src={user.photo_url} alt="Фото профиля" className={styles.avatar} />
                  </div>
                ) : (
                  <span>Не указано</span>
                )}
              </div>
              <div className={styles.profileRow}>
                <span className={styles.label}>Зарегистрирован</span>
                <span>{user.created_at ? new Date(user.created_at).toLocaleString('ru-RU') : 'Неизвестно'}</span>
              </div>
            </section>

            <section className={styles.profileCard}>
              <h2>Редактировать профиль</h2>
              <form className={styles.form} onSubmit={handleSaveProfile}>
                <label className={styles.label}>Имя</label>
                <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} />
                <label className={styles.label}>URL фото</label>
                <input className={styles.input} value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} />
                <button className={styles.button} type="submit">Сохранить профиль</button>
              </form>

              <h2>Сменить пароль</h2>
              <form className={styles.form} onSubmit={handleChangePassword}>
                <label className={styles.label}>Текущий пароль</label>
                <input className={styles.input} type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                <label className={styles.label}>Новый пароль</label>
                <input className={styles.input} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                <button className={styles.button} type="submit">Сменить пароль</button>
              </form>

              {status && <p className={styles.status}>{status}</p>}
            </section>
          </div>
        ) : (
          <p>Загрузка профиля...</p>
        )}
      </div>
    </main>
  );
}
