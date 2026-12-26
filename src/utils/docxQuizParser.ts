import mammoth from 'mammoth';
import { extractTextItems } from 'unpdf';
import type { QuizQuestion } from '../types/school.ts';
import { sanitizePlainText } from './sanitize.ts';

export interface DocxParseResult {
  questions: QuizQuestion[];
  rawTextPreview: string;
  warnings: string[];
}

const LETTER_TO_INDEX: Record<string, number> = {
  A: 0,
  А: 0, // Cyrillic A
  B: 1,
  В: 1, // Cyrillic Ve
  C: 2,
  С: 2, // Cyrillic Es
  D: 3,
  E: 4,
};

function normalizeOptionLetter(raw: string): number | null {
  const upper = raw.trim().toUpperCase();
  return upper in LETTER_TO_INDEX ? LETTER_TO_INDEX[upper] : null;
}

function splitInlineOptions(line: string): { letter: string; body: string; starred: boolean }[] | null {
  // Match lines that contain multiple options like "A) 12  B) 24  C) 36  D) 48"
  // Require start/whitespace before optional "*" so "B) 4* C) 5" marks B rather than C.
  const regex = /(?:^|\s)(\*?[A-Ea-eАВС]\s*[).])\s*/g;
  const matches = Array.from(line.matchAll(regex));
  if (matches.length < 2) return null;

  const items: { letter: string; body: string; starred: boolean }[] = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? line.length) : line.length;
    const prefix = m[1];
    const starredPrefix = prefix.includes('*');
    const letterMatch = prefix.match(/[A-Ea-eАВС]/);
    if (!letterMatch) continue;
    let body = line.slice(start, end).trim();
    const starredSuffix = /(?:\*|✓|\(düzgün\)|\(doğru\))$/i.test(body);
    body = body.replace(/(?:\*|✓|\(düzgün\)|\(doğru\))$/i, '').trim();
    items.push({
      letter: letterMatch[0],
      body,
      starred: starredPrefix || starredSuffix,
    });
  }
  return items.length >= 2 ? items : null;
}

function parseAnswerKeyBlock(lines: string[]): Map<number, string> {
  const keyMap = new Map<number, string>();
  const joined = lines.join('\n');
  const keyStartMatch = joined.match(/(?:cavablar|düzgün cavablar|answer key|ответы)\s*[:\-]?\s*([\s\S]+)$/i);
  const target = keyStartMatch ? keyStartMatch[1] : '';
  if (!target) return keyMap;

  const pairRegex = /(\d{1,3})\s*[\-.:)]\s*([A-Ea-eАВС])/g;
  for (const m of target.matchAll(pairRegex)) {
    const qNum = Number(m[1]);
    if (Number.isInteger(qNum) && qNum > 0) {
      keyMap.set(qNum, m[2].toUpperCase());
    }
  }
  return keyMap;
}

async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  const data = Uint8Array.from(buffer);
  const { items: pages } = await extractTextItems(data);
  const pageTexts: string[] = [];

  for (const pageItems of pages) {
    if (!pageItems || pageItems.length === 0) continue;

    const sorted = [...pageItems]
      .filter((it) => typeof it.str === 'string')
      .sort((a, b) => {
        if (Math.abs(b.y - a.y) > 3.5) return b.y - a.y;
        return a.x - b.x;
      });

    const lines: string[] = [];
    let currentLine: typeof sorted = [];
    let currentY: number | null = null;

    const flushLine = () => {
      if (currentLine.length === 0) return;
      currentLine.sort((a, b) => a.x - b.x);
      let lineStr = '';
      let prevRight = -Infinity;
      for (const item of currentLine) {
        const text = item.str;
        if (!text) continue;
        if (
          lineStr.length > 0 &&
          item.x - prevRight > Math.max(1.5, (item.fontSize || 10) * 0.18)
        ) {
          lineStr += ' ';
        }
        lineStr += text;
        prevRight = Math.max(prevRight, item.x + (item.width || 0));
      }
      const trimmed = lineStr.replace(/\s+/g, ' ').trim();
      if (trimmed) lines.push(trimmed);
      currentLine = [];
    };

    for (const item of sorted) {
      if (!item.str.trim() && !item.hasEOL) continue;
      if (currentY === null || Math.abs(item.y - currentY) > 3.5) {
        flushLine();
        currentY = item.y;
      }
      if (item.str) currentLine.push(item);
      if (item.hasEOL) {
        flushLine();
        currentY = null;
      }
    }
    flushLine();

    if (lines.length > 0) {
      pageTexts.push(lines.join('\n'));
    }
  }

  return pageTexts.join('\n');
}

function parseQuizTextToQuestions(
  rawTextInput: string,
  sourceType: 'docx' | 'pdf'
): DocxParseResult {
  const rawText = rawTextInput.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const answerKeyByNumber = parseAnswerKeyBlock(lines);
  const warnings: string[] = [];

  if (sourceType === 'pdf' && lines.length === 0) {
    warnings.push(
      'PDF faylında seçilə bilən mətn tapılmadı (skan olunmuş şəkil PDF ola bilər). Fayl testə əlavə olundu — sualları aşağıda əl ilə əlavə edə bilərsiniz.'
    );
    return {
      questions: [],
      rawTextPreview: '',
      warnings,
    };
  }

  interface DraftQ {
    qNum: number | null;
    text: string;
    isExplicitOpen: boolean;
    options: string[];
    correctIndex: number;
    expectedAnswer: string;
    explanation: string;
    points: number;
  }

  const drafts: DraftQ[] = [];
  let current: DraftQ | null = null;

  const flushCurrent = () => {
    if (current && current.text.trim()) {
      drafts.push(current);
    }
    current = null;
  };

  for (const line of lines) {
    // Stop if we hit a trailing answer key header after collecting questions
    if (
      drafts.length > 0 &&
      /^(?:cavablar|düzgün cavablar|answer key|ответы)\s*[:\-]?/i.test(line)
    ) {
      flushCurrent();
      break;
    }

    // Check question start: "1. ...", "1) ...", "Sual 1: ...", "1 - ..."
    const qMatch = line.match(/^(?:sual\s*|question\s*|вопрос\s*)?(\d{1,3})\s*[.)\-:]\s+(.+)$/i);
    if (qMatch) {
      const num = Number(qMatch[1]);
      let qBody = qMatch[2].trim();
      const isExplicitOpen = /(?:\[açıq\]|\(açıq(?:\s*sual)?\)|açıq\s*sual\s*:|^\[open\])/i.test(qBody);
      qBody = qBody
        .replace(/(?:\[açıq\]|\(açıq(?:\s*sual)?\)|açıq\s*sual\s*:|\[open\])/gi, '')
        .trim();

      // Check optional points tag like "(5 bal)" or "[2 bal]"
      let points = 1;
      const ptsMatch = qBody.match(/[\[(](\d{1,2})\s*bal[\])]/i);
      if (ptsMatch) {
        points = Math.min(20, Math.max(1, Number(ptsMatch[1]) || 1));
        qBody = qBody.replace(ptsMatch[0], '').trim();
      }

      flushCurrent();
      current = {
        qNum: num,
        text: qBody,
        isExplicitOpen,
        options: [],
        correctIndex: -1,
        expectedAnswer: '',
        explanation: '',
        points,
      };
      continue;
    }

    if (!current) {
      // Also support unnumbered "[Açıq] ..." line
      if (/^(?:\[açıq\]|açıq\s*sual\s*:)/i.test(line)) {
        const cleaned = line.replace(/^(?:\[açıq\]|açıq\s*sual\s*:)/i, '').trim();
        if (cleaned) {
          current = {
            qNum: null,
            text: cleaned,
            isExplicitOpen: true,
            options: [],
            correctIndex: -1,
            expectedAnswer: '',
            explanation: '',
            points: 1,
          };
        }
      }
      continue;
    }

    // Check explanation line
    const expMatch = line.match(/^(?:izah|şərh|explanation|пояснение)\s*[:\-]\s*(.+)$/i);
    if (expMatch) {
      current.explanation = expMatch[1].trim();
      continue;
    }

    // Check answer line: "Cavab: B" or "Cavab: Fotosintez prosesi..."
    const ansMatch = line.match(/^(?:düzgün\s*cavab|doğru\s*cavab|cavab|answer|ответ)\s*[:\-]\s*(.+)$/i);
    if (ansMatch) {
      const val = ansMatch[1].trim();
      const singleLetter = val.match(/^([A-Ea-eАВС])(?:\s*[).])?$/);
      if (singleLetter) {
        const idx = normalizeOptionLetter(singleLetter[1]);
        if (idx !== null) current.correctIndex = idx;
      } else {
        current.expectedAnswer = val;
      }
      continue;
    }

    // Check multiple inline options on same line
    const inlineOpts = splitInlineOptions(line);
    if (inlineOpts) {
      for (const opt of inlineOpts) {
        const optIdx = current.options.length;
        if (opt.starred && current.correctIndex < 0) {
          current.correctIndex = optIdx;
        }
        current.options.push(opt.body);
      }
      continue;
    }

    // Check single option line: "A) ...", "*B) ...", "C. ...", "d) ..."
    const optMatch = line.match(/^(\*?)\s*([A-Ea-eАВС])\s*[).]\s*(.+)$/);
    if (optMatch) {
      const starredPrefix = optMatch[1] === '*';
      let optText = optMatch[3].trim();
      const starredSuffix = /(?:\*|✓|\(düzgün\)|\(doğru\))$/i.test(optText);
      optText = optText.replace(/(?:\*|✓|\(düzgün\)|\(doğru\))$/i, '').trim();

      const optIdx = current.options.length;
      if ((starredPrefix || starredSuffix) && current.correctIndex < 0) {
        current.correctIndex = optIdx;
      }
      current.options.push(optText);
      continue;
    }

    // Continuation of question text if no options have been collected yet
    if (current.options.length === 0 && !current.expectedAnswer) {
      current.text = `${current.text} ${line}`.trim();
    }
  }
  flushCurrent();

  const idPrefix = sourceType === 'pdf' ? 'q_pdf' : 'q_docx';
  const questions: QuizQuestion[] = drafts.slice(0, 60).map((d, idx) => {
    const cleanText = sanitizePlainText(d.text, { maxLength: 1000, multiline: true });
    const cleanOpts = d.options
      .slice(0, 6)
      .map((o) => sanitizePlainText(o, { maxLength: 300 }))
      .filter(Boolean);

    const isOpen = d.isExplicitOpen || cleanOpts.length < 2;
    if (isOpen) {
      return {
        id: `${idPrefix}_${Date.now()}_${idx}`,
        type: 'open',
        text: cleanText,
        options: [],
        correctIndex: -1,
        expectedAnswer: sanitizePlainText(d.expectedAnswer, { maxLength: 1000, multiline: true }) || undefined,
        points: d.points || 1,
        explanation: sanitizePlainText(d.explanation, { maxLength: 600, multiline: true }) || undefined,
      };
    }

    let resolvedCorrect = d.correctIndex;
    if (resolvedCorrect < 0 && d.qNum !== null && answerKeyByNumber.has(d.qNum)) {
      const letterIdx = normalizeOptionLetter(answerKeyByNumber.get(d.qNum)!);
      if (letterIdx !== null) resolvedCorrect = letterIdx;
    }
    if (resolvedCorrect < 0 || resolvedCorrect >= cleanOpts.length) {
      resolvedCorrect = 0;
    }

    return {
      id: `${idPrefix}_${Date.now()}_${idx}`,
      type: 'mcq',
      text: cleanText,
      options: cleanOpts,
      correctIndex: resolvedCorrect,
      points: d.points || 1,
      explanation: sanitizePlainText(d.explanation, { maxLength: 600, multiline: true }) || undefined,
    };
  });

  if (questions.length === 0) {
    warnings.push(
      'Faylda nömrələnmiş sual strukturu (məs: 1. Sual ... A) ... B) ...) tapılmadı. Fayl sənəd kimi testə əlavə olundu — istəsəniz aşağıda sualları əl ilə və ya açıq sual kimi əlavə edə bilərsiniz.'
    );
  }

  return {
    questions,
    rawTextPreview: sanitizePlainText(rawText, { maxLength: 4000, multiline: true }),
    warnings,
  };
}

export async function parseDocxQuizBuffer(buffer: Buffer): Promise<DocxParseResult> {
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new Error('Fayl düzgün Word (.docx) formatında deyil.');
  }

  const extracted = await mammoth.extractRawText({ buffer });
  return parseQuizTextToQuestions(extracted.value || '', 'docx');
}

export async function parsePdfQuizBuffer(buffer: Buffer): Promise<DocxParseResult> {
  const headerSlice = buffer.subarray(0, Math.min(buffer.length, 1024));
  if (buffer.length < 5 || !headerSlice.includes(Buffer.from('%PDF-'))) {
    throw new Error('Fayl düzgün PDF (.pdf) formatında deyil.');
  }

  const rawText = await extractTextFromPdfBuffer(buffer);
  return parseQuizTextToQuestions(rawText, 'pdf');
}

export async function parseQuizDocumentBuffer(
  buffer: Buffer,
  fileName: string
): Promise<DocxParseResult> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) {
    return parsePdfQuizBuffer(buffer);
  }
  return parseDocxQuizBuffer(buffer);
}
