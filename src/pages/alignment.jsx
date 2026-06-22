import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import DNAVisualizer from '../components/DNAVisualizer';
import styles from '../styles/Alignment.module.css';

const presets = [
  {
    name: 'Человеческий ген HBB',
    sequenceA: 'ATGGTGCACCTGACTCCTGAGGAGA',
    sequenceB: 'ATGGTGCACCTGACTCCTGAGGAGA',
  },
  {
    name: 'Вирусный отрезок',
    sequenceA: 'ATGCTAGCTTACCGTACCGTTAGC',
    sequenceB: 'ATGCTAGCTTATCGTATCGTTAGC',
  },
  {
    name: 'Набор белка',
    sequenceA: 'ACGTACGTGACCTGACGTAG',
    sequenceB: 'ACGTGCGTGACCTGACGTTG',
  },
];

const complementMap = {
  A: 'T',
  T: 'A',
  U: 'A',
  C: 'G',
  G: 'C',
};

function cleanSequence(sequence) {
  return sequence.toUpperCase().replace(/[^ACGTU\n]/g, '');
}

function complementSequence(sequence) {
  return sequence
    .toUpperCase()
    .split('')
    .map((char) => complementMap[char] || char)
    .join('');
}

function reverseSequence(sequence) {
  return sequence.split('').reverse().join('');
}

function transcribeSequence(sequence) {
  return sequence.replace(/T/g, 'U');
}

function calculateAnalysis(alignedA, alignedB) {
  let matches = 0;
  let mismatches = 0;
  let gaps = 0;
  for (let i = 0; i < alignedA.length; i += 1) {
    if (alignedA[i] === '-' || alignedB[i] === '-') {
      gaps += 1;
    } else if (alignedA[i] === alignedB[i]) {
      matches += 1;
    } else {
      mismatches += 1;
    }
  }

  const identity = matches + mismatches > 0 ? Math.round((matches / (matches + mismatches)) * 100) : 0;
  const gcContent = Math.round(
    ((alignedA + alignedB).split('').filter((n) => n === 'G' || n === 'C').length / Math.max(1, alignedA.length + alignedB.length)) * 100
  );

  return { matches, mismatches, gaps, identity, gcContent };
}

function downloadFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function Alignment() {
  const [sequenceA, setSequenceA] = useState('ATGCATTCGGA');
  const [sequenceB, setSequenceB] = useState('ATGCGTTCGAA');
  const [method, setMethod] = useState('needleman-wunsch');
  const [result, setResult] = useState(null);
  const [results, setResults] = useState([]);
  const [selectedResultIndex, setSelectedResultIndex] = useState(0);
  const [status, setStatus] = useState('');
  const [history, setHistory] = useState([]);
  const [analysis, setAnalysis] = useState({ matches: 0, mismatches: 0, gaps: 0, identity: 0, gcContent: 0 });
  const [motif, setMotif] = useState('');
  const [motifMatches, setMotifMatches] = useState([]);
  const [exportEnabled, setExportEnabled] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('dnaToken');
      if (!token) {
        router.push('/login');
        return;
      }

      const storedHistory = localStorage.getItem('dnaHistory');
      if (storedHistory) {
        try {
          setHistory(JSON.parse(storedHistory));
        } catch (e) {
          localStorage.removeItem('dnaHistory');
        }
      }
    }
  }, [router]);

  const rawSummary = useMemo(() => {
    const cleanedA = cleanSequence(sequenceA).replace(/\n/g, '');
    const cleanedB = cleanSequence(sequenceB).replace(/\n/g, '');

    return {
      lengthA: cleanedA.length,
      lengthB: cleanedB.length,
      gcA: Math.round((cleanedA.split('').filter((n) => n === 'G' || n === 'C').length / Math.max(1, cleanedA.length)) * 100),
      gcB: Math.round((cleanedB.split('').filter((n) => n === 'G' || n === 'C').length / Math.max(1, cleanedB.length)) * 100),
    };
  }, [sequenceA, sequenceB]);

  const cleanedSequenceB = useMemo(
    () => sequenceB.split(/\r?\n/).map((line) => cleanSequence(line)).filter(Boolean),
    [sequenceB]
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus('Выполняется сравнение...');
    const token = localStorage.getItem('dnaToken');
    if (!token) {
      setStatus('Требуется вход.');
      return;
    }

    const response = await fetch('/api/alignment/calculate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ sequenceA: cleanSequence(sequenceA), sequenceB, method }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setStatus(payload.message || 'Ошибка при расчете.');
      return;
    }

    const data = await response.json();
    const resultItems = Array.isArray(data) ? data : [data];
    const firstResult = resultItems[0];
    const firstAnalysis = firstResult.analysis || calculateAnalysis(firstResult.alignedA, firstResult.alignedB);

    setResults(resultItems);
    setSelectedResultIndex(0);
    setResult(firstResult);
    setAnalysis(firstAnalysis);
    setExportEnabled(true);
    setStatus(`Готово! Найдено ${resultItems.length} выравниваний.`);

    const entry = {
      id: Date.now(),
      date: new Date().toLocaleString('ru-RU'),
      method,
      score: firstResult.score,
      identity: firstAnalysis.identity,
      comparisions: resultItems.length,
      sequenceA: cleanSequence(sequenceA),
      sequenceB: cleanedSequenceB.join(' | '),
      type: firstResult.type,
    };

    const nextHistory = [entry, ...history].slice(0, 8);
    setHistory(nextHistory);
    localStorage.setItem('dnaHistory', JSON.stringify(nextHistory));
  }

  function applyPreset(preset) {
    setSequenceA(preset.sequenceA);
    setSequenceB(preset.sequenceB);
    setStatus(`Загружен пресет: ${preset.name}`);
  }

  function generateRandomSequence() {
    const letters = ['A', 'C', 'G', 'T'];
    const randomSeq = Array.from({ length: 24 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
    setSequenceB(randomSeq);
    setStatus('Сгенерирована случайная последовательность B.');
  }

  function applyComplement() {
    setSequenceA(complementSequence(sequenceA));
    setStatus('Применено комплементарное отображение для A.');
  }

  function applyReverseComplement() {
    setSequenceA(reverseSequence(complementSequence(sequenceA)));
    setStatus('Применено обратное комплементарное отображение для A.');
  }

  function applyTranscribe() {
    setSequenceA(transcribeSequence(cleanSequence(sequenceA)));
    setStatus('Последовательность A транскрибирована в РНК.');
  }

  function reverseSequenceB() {
    setSequenceB(
      sequenceB
        .split(/\r?\n/)
        .map((line) => reverseSequence(cleanSequence(line)))
        .join('\n')
    );
    setStatus('Последовательность B перевёрнута.');
  }

  function applyReverseComplementB() {
    setSequenceB(
      sequenceB
        .split(/\r?\n/)
        .map((line) => reverseSequence(complementSequence(cleanSequence(line))))
        .join('\n')
    );
    setStatus('К B применено обратное комплементарное отображение.');
  }

  function shuffleSequence(sequence) {
    return sequence.split('').sort(() => Math.random() - 0.5).join('');
  }

  function shuffleSequenceB() {
    setSequenceB(
      sequenceB
        .split(/\r?\n/)
        .map((line) => shuffleSequence(cleanSequence(line)))
        .join('\n')
    );
    setStatus('Последовательность B перемешана случайным образом.');
  }

  function clearSequenceA() {
    setSequenceA('');
    setStatus('Последовательность A очищена.');
  }

  function clearSequenceB() {
    setSequenceB('');
    setStatus('Последовательность B очищена.');
  }

  function selectResult(index) {
    const selected = results[index];
    if (!selected) return;
    setSelectedResultIndex(index);
    setResult(selected);
    setAnalysis(selected.analysis || calculateAnalysis(selected.alignedA, selected.alignedB));
    setStatus(`Показан результат ${index + 1}.`);
  }

  function findMotifMatches(sequence, motifPattern) {
    const pattern = motifPattern.toUpperCase().replace(/[^ACGTU]/g, '');
    if (!pattern || pattern.length === 0) return [];

    const matches = [];
    const search = sequence.toUpperCase();
    let position = search.indexOf(pattern);
    while (position !== -1) {
      matches.push({ position: position + 1, motif: pattern });
      position = search.indexOf(pattern, position + 1);
    }
    return matches;
  }

  function handleMotifSearch() {
    if (!result) {
      setStatus('Сначала выполните выравнивание.');
      return;
    }

    const matches = findMotifMatches(result.alignedA, motif);
    setMotifMatches(matches);
    setStatus(matches.length ? `Найдено ${matches.length} мотивов в A.` : 'Мотивы не найдены.');
  }

  function copyToClipboard(text, label) {
    if (!navigator.clipboard) {
      setStatus('Буфер обмена недоступен.');
      return;
    }

    navigator.clipboard.writeText(text).then(() => {
      setStatus(`${label} скопирован в буфер обмена.`);
    });
  }

  function exportJson() {
    if (!result || !exportEnabled) return;
    downloadFile('dna-alignment-result.json', JSON.stringify({ result, analysis, rawSummary }, null, 2));
  }

  function exportCsv() {
    if (!result || !exportEnabled) return;
    const csv = [
      ['Параметр', 'Значение'],
      ['Метод', result.type],
      ['Счет', result.score],
      ['Совпадения', analysis.matches],
      ['Несовпадения', analysis.mismatches],
      ['Пробелы', analysis.gaps],
      ['Идентичность (%)', analysis.identity],
      ['GC-содержание (%)', analysis.gcContent],
    ]
      .map((row) => row.join(','))
      .join('\n');
    downloadFile('dna-alignment-summary.csv', csv);
  }

  return (
    <main className={styles.main}>
      <div className={styles.headerCard}>
        <div>
          <h1 className={styles.title}>DNA Alignment Lab</h1>
          <p className={styles.lead}>Сравнивай ДНК-последовательности, анализируй матчи и визуализируй выравнивание.</p>
        </div>
        <div className={styles.featureChips}>
          <span className={styles.chip}>Needleman-Wunsch</span>
          <span className={styles.chip}>Smith-Waterman</span>
          <span className={styles.chip}>Визуализация</span>
          <span className={styles.chip}>GC анализ</span>
          <span className={styles.chip}>Мульти-выравнивание</span>
          <span className={styles.chip}>Экспорт</span>
        </div>
      </div>

      <div className={styles.grid}>
        <section className={styles.panel}>
          <h2>Сравнение последовательностей</h2>
          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Последовательность A</label>
              <textarea className={styles.field} value={sequenceA} onChange={(e) => setSequenceA(e.target.value)} rows={4} />
              <div className={styles.counter}>Длина: {rawSummary.lengthA} | GC: {rawSummary.gcA}%</div>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Последовательность B (можно вставить несколько, по одной строке)</label>
              <textarea className={styles.field} value={sequenceB} onChange={(e) => setSequenceB(e.target.value)} rows={6} />
              <div className={styles.counter}>Число строк: {cleanedSequenceB.length} | Длина: {rawSummary.lengthB} | GC: {rawSummary.gcB}%</div>
            </div>

            <div className={styles.actionsRow}>
              <div>
                <label className={styles.label}>Метод</label>
                <select className={styles.field} value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="needleman-wunsch">Needleman-Wunsch</option>
                  <option value="smith-waterman">Smith-Waterman</option>
                </select>
              </div>
              <div className={styles.quickActions}>
                <button type="button" className={styles.secondaryButton} onClick={generateRandomSequence}>Случайный B</button>
                <button type="button" className={styles.secondaryButton} onClick={() => applyPreset(presets[1])}>Пресет</button>
              </div>
            </div>

            <div className={styles.utilityRow}>
              <button type="button" className={styles.secondaryButton} onClick={reverseSequenceB}>Перевернуть B</button>
              <button type="button" className={styles.secondaryButton} onClick={applyReverseComplementB}>Обратный комплемент B</button>
              <button type="button" className={styles.secondaryButton} onClick={shuffleSequenceB}>Перемешать B</button>
              <button type="button" className={styles.secondaryButton} onClick={clearSequenceA}>Очистить A</button>
              <button type="button" className={styles.secondaryButton} onClick={clearSequenceB}>Очистить B</button>
            </div>

            <div className={styles.actionsRow}>
              <button type="button" className={styles.secondaryButton} onClick={applyComplement}>Комплемент</button>
              <button type="button" className={styles.secondaryButton} onClick={applyReverseComplement}>Обратный комплемент</button>
              <button type="button" className={styles.secondaryButton} onClick={applyTranscribe}>Транскрипция</button>
            </div>

            <button className={styles.button} type="submit">Сравнить</button>
          </form>

          <div className={styles.presetList}>
            {presets.map((preset) => (
              <button key={preset.name} type="button" className={styles.presetButton} onClick={() => applyPreset(preset)}>
                {preset.name}
              </button>
            ))}
          </div>

          <div className={styles.motifPanel}>
            <label className={styles.label}>Поиск мотива в A</label>
            <div className={styles.motifRow}>
              <input
                className={styles.field}
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                placeholder="Например ATG или AUG"
              />
              <button type="button" className={styles.secondaryButton} onClick={handleMotifSearch}>Найти мотив</button>
            </div>
            {motifMatches.length > 0 && (
              <div className={styles.motifMatches}>
                {motifMatches.map((match, index) => (
                  <div key={index} className={styles.motifMatch}>
                    {match.motif} @ {match.position}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <aside className={styles.summaryPanel}>
          <div className={styles.summaryCard}>
            <h2>Статистика</h2>
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <strong>{analysis.identity}%</strong>
                <span>Идентичность</span>
              </div>
              <div className={styles.statCard}>
                <strong>{analysis.matches}</strong>
                <span>Совпадения</span>
              </div>
              <div className={styles.statCard}>
                <strong>{analysis.mismatches}</strong>
                <span>Несовпадения</span>
              </div>
              <div className={styles.statCard}>
                <strong>{analysis.gaps}</strong>
                <span>Разрывы</span>
              </div>
            </div>
          </div>

          <div className={styles.historyCard}>
            <h2>История</h2>
            {history.length === 0 ? (
              <p>Ни одного сравнения ещё не было.</p>
            ) : (
              <div className={styles.historyList}>
                {history.map((entry) => (
                  <div key={entry.id} className={styles.historyItem}>
                    <strong>{entry.method}</strong>
                    <span>{entry.score} | {entry.identity}%</span>
                    <small>{entry.date}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      <p className={styles.status}>{status}</p>

      {result && (
        <section className={styles.resultCard}>
          <div className={styles.resultHeader}>
            <div>
              <h2>Визуализация выравнивания</h2>
              <p>Показывает сходимость, несовпадения и пропуски в последовательностях.</p>
            </div>
            <div className={styles.exportButtons}>
              <button className={styles.secondaryButton} type="button" onClick={exportJson}>Экспорт JSON</button>
              <button className={styles.secondaryButton} type="button" onClick={exportCsv}>Экспорт CSV</button>
            </div>
          </div>

          <div className={styles.scoreBar}>
            <div className={styles.scoreLabel}>Счет выравнивания</div>
            <div className={styles.scoreValue}>{result.score}</div>
          </div>

          {results.length > 1 && (
            <div className={styles.resultTabs}>
              {results.map((item, index) => (
                <button
                  key={`${item.sequenceB}-${index}`}
                  type="button"
                  className={`${styles.resultTab} ${selectedResultIndex === index ? styles.activeTab : ''}`}
                  onClick={() => selectResult(index)}
                >
                  Результат {index + 1}
                </button>
              ))}
            </div>
          )}

          <div className={styles.resultActions}>
            <button type="button" className={styles.secondaryButton} onClick={() => copyToClipboard(result.alignedA, 'A')}>Копировать A</button>
            <button type="button" className={styles.secondaryButton} onClick={() => copyToClipboard(result.alignedB, 'B')}>Копировать B</button>
          </div>

          <DNAVisualizer alignedA={result.alignedA} alignedB={result.alignedB} />

          <div className={styles.alignBox}>
            <pre className={styles.codeBlock}>{result.alignedA}</pre>
            <pre className={styles.codeBlock}>{result.alignedB}</pre>
          </div>
        </section>
      )}
    </main>
  );
}
