import { useEffect, useState } from 'react';
import styles from '../styles/Admin.module.css';

export default function AdminPanel() {
  const [data, setData] = useState(null);
  const [activities, setActivities] = useState([]);
  const [status, setStatus] = useState('Загрузка...');
  const [alignmentSearch, setAlignmentSearch] = useState('');
  const [alignmentSort, setAlignmentSort] = useState('date');
  const [alignmentFrom, setAlignmentFrom] = useState('');
  const [alignmentTo, setAlignmentTo] = useState('');
  const [activitySearch, setActivitySearch] = useState('');
  const [activitySort, setActivitySort] = useState('date');
  const [activityFrom, setActivityFrom] = useState('');
  const [activityTo, setActivityTo] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('dnaToken');
    if (!token) {
      window.location.href = '/login';
      return;
    }

    Promise.all([
      fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/admin/activity', { headers: { Authorization: `Bearer ${token}` } }),
    ])
      .then(async ([usersRes, activitiesRes]) => {
        if (!usersRes.ok) throw new Error('users');
        if (!activitiesRes.ok) throw new Error('activities');
        const usersData = await usersRes.json();
        const activitiesData = await activitiesRes.json();
        setData(usersData);
        setActivities(activitiesData.activities);
        setStatus('');
      })
      .catch(() => {
        localStorage.removeItem('dnaToken');
        localStorage.removeItem('dnaUser');
        window.location.href = '/login';
      });
  }, []);

  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <h1 className={styles.title}>Админ-панель</h1>
        {status && <p>{status}</p>}
        {data && (
          <>
            <section className={styles.section}>
              <h2>Пользователи</h2>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th className={styles.headerCell}>ID</th>
                      <th className={styles.headerCell}>Почта</th>
                      <th className={styles.headerCell}>Роль</th>
                      <th className={styles.headerCell}>Имя</th>
                      <th className={styles.headerCell}>Фото</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.users.map((user) => (
                      <tr key={user.id} className={styles.row}>
                        <td className={styles.cell}>{user.id}</td>
                        <td className={styles.cell}>{user.email}</td>
                        <td className={styles.cell}>{user.role}</td>
                        <td className={styles.cell}>{user.name || '-'}</td>
                        <td className={styles.cell}>{user.photo_url ? <a href={user.photo_url} target="_blank" rel="noreferrer">Фото</a> : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={styles.section}>
              <h2>История выравниваний</h2>
              <div className={styles.filterRow}>
                <input
                  className={styles.filterInput}
                  value={alignmentSearch}
                  onChange={(e) => setAlignmentSearch(e.target.value)}
                  placeholder="Искать по почте или методу"
                />
                <input
                  className={styles.filterDate}
                  type="date"
                  value={alignmentFrom}
                  onChange={(e) => setAlignmentFrom(e.target.value)}
                />
                <input
                  className={styles.filterDate}
                  type="date"
                  value={alignmentTo}
                  onChange={(e) => setAlignmentTo(e.target.value)}
                />
                <select className={styles.filterSelect} value={alignmentSort} onChange={(e) => setAlignmentSort(e.target.value)}>
                  <option value="date">Сортировать по дате</option>
                  <option value="score">Сортировать по счету</option>
                </select>
              </div>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th className={styles.headerCell}>ID</th>
                      <th className={styles.headerCell}>Пользователь</th>
                      <th className={styles.headerCell}>Метод</th>
                      <th className={styles.headerCell}>Счет</th>
                      <th className={styles.headerCell}>Дата</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.alignments
                      .filter((item) => {
                        const query = alignmentSearch.toLowerCase();
                        const withinSearch =
                          item.user_email?.toLowerCase().includes(query) ||
                          item.type?.toLowerCase().includes(query) ||
                          query === '';
                        const date = new Date(item.created_at);
                        const fromDate = alignmentFrom ? new Date(alignmentFrom) : null;
                        const toDate = alignmentTo ? new Date(alignmentTo) : null;
                        const withinFrom = fromDate ? date >= fromDate : true;
                        const withinTo = toDate ? date <= new Date(toDate.getTime() + 24 * 60 * 60 * 1000 - 1) : true;
                        return withinSearch && withinFrom && withinTo;
                      })
                      .sort((a, b) => {
                        if (alignmentSort === 'score') {
                          return b.score - a.score;
                        }
                        return new Date(b.created_at) - new Date(a.created_at);
                      })
                      .map((item) => (
                        <tr key={item.id} className={styles.row}>
                          <td className={styles.cell}>{item.id}</td>
                          <td className={styles.cell}>{item.user_email || item.user_id}</td>
                          <td className={styles.cell}>{item.type}</td>
                          <td className={styles.cell}>{item.score}</td>
                          <td className={styles.cell}>{new Date(item.created_at).toLocaleString('ru-RU')}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={styles.section}>
              <h2>Действия пользователей</h2>
              <div className={styles.filterRow}>
                <input
                  className={styles.filterInput}
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Искать по почте или действию"
                />
                <input
                  className={styles.filterDate}
                  type="date"
                  value={activityFrom}
                  onChange={(e) => setActivityFrom(e.target.value)}
                />
                <input
                  className={styles.filterDate}
                  type="date"
                  value={activityTo}
                  onChange={(e) => setActivityTo(e.target.value)}
                />
                <select className={styles.filterSelect} value={activitySort} onChange={(e) => setActivitySort(e.target.value)}>
                  <option value="date">Сортировать по дате</option>
                  <option value="action">Сортировать по действию</option>
                </select>
              </div>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th className={styles.headerCell}>ID</th>
                      <th className={styles.headerCell}>Почта</th>
                      <th className={styles.headerCell}>Действие</th>
                      <th className={styles.headerCell}>Детали</th>
                      <th className={styles.headerCell}>Дата</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activities
                      .filter((item) => {
                        const query = activitySearch.toLowerCase();
                        const withinSearch =
                          item.email?.toLowerCase().includes(query) ||
                          item.action?.toLowerCase().includes(query) ||
                          query === '';
                        const date = new Date(item.created_at);
                        const fromDate = activityFrom ? new Date(activityFrom) : null;
                        const toDate = activityTo ? new Date(activityTo) : null;
                        const withinFrom = fromDate ? date >= fromDate : true;
                        const withinTo = toDate ? date <= new Date(toDate.getTime() + 24 * 60 * 60 * 1000 - 1) : true;
                        return withinSearch && withinFrom && withinTo;
                      })
                      .sort((a, b) => {
                        if (activitySort === 'action') {
                          return a.action.localeCompare(b.action);
                        }
                        return new Date(b.created_at) - new Date(a.created_at);
                      })
                      .map((item) => (
                        <tr key={item.id} className={styles.row}>
                          <td className={styles.cell}>{item.id}</td>
                          <td className={styles.cell}>{item.email}</td>
                          <td className={styles.cell}>{item.action}</td>
                          <td className={styles.cell}>{item.detail || '-'}</td>
                          <td className={styles.cell}>{new Date(item.created_at).toLocaleString('ru-RU')}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
