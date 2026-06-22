import styles from '../styles/Alignment.module.css';

const nucleotideColors = {
  A: '#22c55e',
  C: '#38bdf8',
  G: '#fbbf24',
  T: '#f97316',
  '-': '#475569',
};

export default function DNAVisualizer({ alignedA, alignedB }) {
  if (!alignedA || !alignedB) {
    return null;
  }

  return (
    <div className={styles.visualizer}>
      <div className={styles.visualizerRow}>
        <span className={styles.visualizerLabel}>A:</span>
        <div className={styles.visualizerLine}>
          {alignedA.split('').map((letter, index) => (
            <span
              key={index}
              className={styles.visualizerCell}
              style={{ background: nucleotideColors[letter] || '#334155' }}
            >
              {letter}
            </span>
          ))}
        </div>
      </div>
      <div className={styles.visualizerRow}>
        <span className={styles.visualizerLabel}>B:</span>
        <div className={styles.visualizerLine}>
          {alignedB.split('').map((letter, index) => (
            <span
              key={index}
              className={styles.visualizerCell}
              style={{ background: nucleotideColors[letter] || '#334155' }}
            >
              {letter}
            </span>
          ))}
        </div>
      </div>
      <div className={styles.visualizerKey}>
        <span>Цвета по нуклеотидам</span>
        <div className={styles.keyList}>
          {Object.entries(nucleotideColors).map(([letter, color]) => (
            <div key={letter} className={styles.keyItem}>
              <span className={styles.keySwatch} style={{ background: color }} />
              {letter === '-' ? 'Пробел' : letter}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
