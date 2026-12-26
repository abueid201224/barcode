import type { Code128Subset } from '../types/barcode';

/**
 * ISO/IEC 15417 Code 128 Standard Bar/Space Patterns (codes 0..106).
 * Each digit represents bar/space module width (1..4).
 * Codes 0..105 have 6 elements totaling 11 modules.
 * Code 106 (Stop) has 7 elements totaling 13 modules.
 */
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

const START_A = 103;
const START_B = 104;
const START_C = 105;
const STOP_CODE = 106;

const SHIFT = 98;
const CODE_C = 99;
const CODE_B = 100;
const CODE_A = 101;

export interface BarRect {
  x: number; // in modules
  width: number; // in modules
}

export interface Code128Encoded {
  valid: boolean;
  error?: string;
  normalizedText: string;
  codes: number[];
  bars: BarRect[];
  totalModules: number;
  checksum: number;
  usedSubsets: string;
}

function isDigit(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return c >= 48 && c <= 57;
}

function countConsecutiveDigits(text: string, start: number): number {
  let count = 0;
  while (start + count < text.length && isDigit(text[start + count])) {
    count++;
  }
  return count;
}

function canEncodeA(code: number): boolean {
  return code >= 0 && code <= 95;
}

function canEncodeB(code: number): boolean {
  return code >= 32 && code <= 127;
}

function valueA(charCode: number): number {
  return charCode < 32 ? charCode + 64 : charCode - 32;
}

function valueB(charCode: number): number {
  return charCode - 32;
}

export function encodeCode128(input: string, subset: Code128Subset = 'auto'): Code128Encoded {
  const text = input ?? '';
  if (text.length === 0) {
    return {
      valid: false,
      error: 'أدخل قيمة الباركود أولاً',
      normalizedText: '',
      codes: [],
      bars: [],
      totalModules: 0,
      checksum: 0,
      usedSubsets: '',
    };
  }

  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (ch > 127) {
      return {
        valid: false,
        error: 'باركود Code 128 يدعم الأحرف الإنجليزية والأرقام والرموز القياسية (ASCII) فقط داخل الكود.',
        normalizedText: text,
        codes: [],
        bars: [],
        totalModules: 0,
        checksum: 0,
        usedSubsets: '',
      };
    }
  }

  if (subset === 'C') {
    if (!/^\d+$/.test(text)) {
      return {
        valid: false,
        error: 'نمط Code 128C يقبل أرقاماً فقط (0-9). استخدم الوضع التلقائي أو B للنصوص.',
        normalizedText: text,
        codes: [],
        bars: [],
        totalModules: 0,
        checksum: 0,
        usedSubsets: 'C',
      };
    }
    const padded = text.length % 2 === 1 ? '0' + text : text;
    const codes: number[] = [START_C];
    for (let i = 0; i < padded.length; i += 2) {
      codes.push(parseInt(padded.slice(i, i + 2), 10));
    }
    return finalizeCode128(codes, padded, '128C');
  }

  if (subset === 'B') {
    for (let i = 0; i < text.length; i++) {
      if (!canEncodeB(text.charCodeAt(i))) {
        return {
          valid: false,
          error: 'نمط Code 128B لا يدعم محارف التحكم (ASCII < 32). اختر الوضع التلقائي.',
          normalizedText: text,
          codes: [],
          bars: [],
          totalModules: 0,
          checksum: 0,
          usedSubsets: 'B',
        };
      }
    }
    const codes: number[] = [START_B];
    for (let i = 0; i < text.length; i++) {
      codes.push(valueB(text.charCodeAt(i)));
    }
    return finalizeCode128(codes, text, '128B');
  }

  if (subset === 'A') {
    for (let i = 0; i < text.length; i++) {
      if (!canEncodeA(text.charCodeAt(i))) {
        return {
          valid: false,
          error: 'نمط Code 128A لا يدعم الأحرف الإنجليزية الصغيرة (a-z). اختر الوضع التلقائي أو B.',
          normalizedText: text,
          codes: [],
          bars: [],
          totalModules: 0,
          checksum: 0,
          usedSubsets: 'A',
        };
      }
    }
    const codes: number[] = [START_A];
    for (let i = 0; i < text.length; i++) {
      codes.push(valueA(text.charCodeAt(i)));
    }
    return finalizeCode128(codes, text, '128A');
  }

  // Auto-optimizing Code 128 encoder (minimizes bar width using C for digit runs)
  const codes: number[] = [];
  const used = new Set<string>();
  let pos = 0;
  const n = text.length;

  const initialDigits = countConsecutiveDigits(text, 0);
  let currentSet: 'A' | 'B' | 'C';

  if (initialDigits >= 4 || (initialDigits === n && n >= 2 && n % 2 === 0)) {
    currentSet = 'C';
    codes.push(START_C);
    used.add('C');
  } else {
    // Choose A if control characters appear before lowercase, otherwise B
    let preferA = false;
    for (let i = 0; i < n; i++) {
      const c = text.charCodeAt(i);
      if (c < 32) {
        preferA = true;
        break;
      }
      if (c >= 96) {
        preferA = false;
        break;
      }
    }
    currentSet = preferA ? 'A' : 'B';
    codes.push(currentSet === 'A' ? START_A : START_B);
    used.add(currentSet);
  }

  while (pos < n) {
    if (currentSet === 'C') {
      const digits = countConsecutiveDigits(text, pos);
      if (digits >= 2) {
        codes.push(parseInt(text.slice(pos, pos + 2), 10));
        pos += 2;
        continue;
      }
      // Need to switch out of C
      const nextChar = text.charCodeAt(pos);
      if (nextChar < 32) {
        codes.push(CODE_A);
        currentSet = 'A';
        used.add('A');
      } else {
        codes.push(CODE_B);
        currentSet = 'B';
        used.add('B');
      }
      continue;
    }

    // In A or B, check if switching to C is worthwhile
    const digits = countConsecutiveDigits(text, pos);
    if (digits >= 4 && (pos + digits < n || digits % 2 === 0)) {
      if (digits % 2 === 1) {
        // Encode 1 digit in current set, then switch to C for even remainder
        const c = text.charCodeAt(pos);
        codes.push(currentSet === 'A' ? valueA(c) : valueB(c));
        pos += 1;
      }
      codes.push(CODE_C);
      currentSet = 'C';
      used.add('C');
      continue;
    }

    const ch = text.charCodeAt(pos);
    if (currentSet === 'A') {
      if (canEncodeA(ch)) {
        codes.push(valueA(ch));
        pos++;
      } else {
        // Check if next character also requires B
        const nextRequiresB = pos + 1 < n && !canEncodeA(text.charCodeAt(pos + 1));
        if (nextRequiresB) {
          codes.push(CODE_B);
          currentSet = 'B';
          used.add('B');
        } else {
          codes.push(SHIFT);
          codes.push(valueB(ch));
          used.add('B');
          pos++;
        }
      }
    } else {
      // currentSet === 'B'
      if (canEncodeB(ch)) {
        codes.push(valueB(ch));
        pos++;
      } else {
        const nextRequiresA = pos + 1 < n && !canEncodeB(text.charCodeAt(pos + 1));
        if (nextRequiresA) {
          codes.push(CODE_A);
          currentSet = 'A';
          used.add('A');
        } else {
          codes.push(SHIFT);
          codes.push(valueA(ch));
          used.add('A');
          pos++;
        }
      }
    }
  }

  return finalizeCode128(codes, text, `Auto (${Array.from(used).join('+')})`);
}

function finalizeCode128(codes: number[], normalizedText: string, usedSubsets: string): Code128Encoded {
  let sum = codes[0];
  for (let i = 1; i < codes.length; i++) {
    sum += codes[i] * i;
  }
  const checksum = sum % 103;
  const fullCodes = [...codes, checksum, STOP_CODE];

  const bars: BarRect[] = [];
  let cursor = 0;

  for (const code of fullCodes) {
    const pattern = CODE128_PATTERNS[code];
    for (let i = 0; i < pattern.length; i++) {
      const w = parseInt(pattern[i], 10);
      if (i % 2 === 0) {
        bars.push({ x: cursor, width: w });
      }
      cursor += w;
    }
  }

  return {
    valid: true,
    normalizedText,
    codes: fullCodes,
    bars,
    totalModules: cursor,
    checksum,
    usedSubsets,
  };
}
