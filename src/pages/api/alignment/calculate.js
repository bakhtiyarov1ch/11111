import { openDB } from '../../../lib/db.js';
import { verifyToken } from '../../../lib/auth.js';

function needlemanWunsch(a, b) {
  const gap = -1;
  const match = 2;
  const mismatch = -1;
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));

  for (let i = 0; i <= n; i++) dp[i][0] = i * gap;
  for (let j = 0; j <= m; j++) dp[0][j] = j * gap;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const scoreDiag = dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch);
      const scoreUp = dp[i - 1][j] + gap;
      const scoreLeft = dp[i][j - 1] + gap;
      dp[i][j] = Math.max(scoreDiag, scoreUp, scoreLeft);
    }
  }

  let alignedA = '';
  let alignedB = '';
  let i = n;
  let j = m;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch)) {
      alignedA = a[i - 1] + alignedA;
      alignedB = b[j - 1] + alignedB;
      i -= 1;
      j -= 1;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + gap) {
      alignedA = a[i - 1] + alignedA;
      alignedB = '-' + alignedB;
      i -= 1;
    } else {
      alignedA = '-' + alignedA;
      alignedB = b[j - 1] + alignedB;
      j -= 1;
    }
  }

  return { score: dp[n][m], alignedA, alignedB };
}

function cleanSequence(sequence) {
  return sequence.toUpperCase().replace(/[^ACGTU]/g, '');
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

function smithWaterman(a, b) {
  const gap = -1;
  const match = 2;
  const mismatch = -1;
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  let maxScore = 0;
  let maxPos = [0, 0];

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const scoreDiag = dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch);
      const scoreUp = dp[i - 1][j] + gap;
      const scoreLeft = dp[i][j - 1] + gap;
      dp[i][j] = Math.max(0, scoreDiag, scoreUp, scoreLeft);
      if (dp[i][j] > maxScore) {
        maxScore = dp[i][j];
        maxPos = [i, j];
      }
    }
  }

  let alignedA = '';
  let alignedB = '';
  let [i, j] = maxPos;

  while (i > 0 && j > 0 && dp[i][j] !== 0) {
    if (dp[i][j] === dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch)) {
      alignedA = a[i - 1] + alignedA;
      alignedB = b[j - 1] + alignedB;
      i -= 1;
      j -= 1;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + gap) {
      alignedA = a[i - 1] + alignedA;
      alignedB = '-' + alignedB;
      i -= 1;
    } else {
      alignedA = '-' + alignedA;
      alignedB = b[j - 1] + alignedB;
      j -= 1;
    }
  }

  return { score: maxScore, alignedA, alignedB };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    res.status(401).json({ message: 'Missing authorization token' });
    return;
  }

  try {
    const user = verifyToken(token);
    const { sequenceA, sequenceB, method } = req.body;

    if (!sequenceA || !sequenceB || !method) {
      res.status(400).json({ message: 'All fields are required' });
      return;
    }

    const validA = cleanSequence(sequenceA);
    const linesB = sequenceB
      .split(/\r?\n/)
      .map((line) => cleanSequence(line))
      .filter(Boolean);

    if (!validA || linesB.length === 0) {
      res.status(400).json({ message: 'Неверные последовательности. Используйте A, C, G, T.' });
      return;
    }

    const aligner = method === 'smith-waterman' ? smithWaterman : needlemanWunsch;
    const db = await openDB();
    const results = [];

    for (const lineB of linesB) {
      const result = aligner(validA, lineB);
      const analysis = calculateAnalysis(result.alignedA, result.alignedB);
      const payload = { ...result, type: method, sequenceA: validA, sequenceB: lineB, analysis };

      await db.from('alignments').insert([
        {
          user_id: user.userId,
          type: method,
          sequence_a: validA,
          sequence_b: lineB,
          score: result.score,
          result: payload,
        },
      ]);

      results.push(payload);
    }

    res.status(200).json(results.length === 1 ? results[0] : results);
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
}
