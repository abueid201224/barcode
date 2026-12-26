import * as XLSX from 'xlsx';
import type {
  BarcodeLabelItem,
  Code128Subset,
  LabelItemOverrides,
  LabelRotation,
  PrintConfig,
  PrinterBrand,
  SequentialExecutionStage,
  ZebraDpi,
  ZebraMediaType,
} from '../types/barcode';
import { HP_A4_PRESETS, ZEBRA_PRESETS } from '../data/presets';

export interface ExcelColumnSpec {
  key: string;
  headerAr: string;
  headerEn: string;
  required: boolean;
  example: string;
  acceptedValues: string;
}

export const STANDARD_EXCEL_SCHEMA: ExcelColumnSpec[] = [
  {
    key: 'code',
    headerAr: 'كود_الباركود',
    headerEn: 'code',
    required: true,
    example: 'PRD-2026-001',
    acceptedValues: 'أرقام أو حروف إنجليزية (Code 128)',
  },
  {
    key: 'title',
    headerAr: 'اسم_الصنف',
    headerEn: 'title',
    required: false,
    example: 'قهوة مختصة 250 جم',
    acceptedValues: 'أي نص عربي أو إنجليزي (اختياري)',
  },
  {
    key: 'subtitle',
    headerAr: 'السعر_او_الوصف',
    headerEn: 'subtitle',
    required: false,
    example: '185.00 ج.م',
    acceptedValues: 'السعر أو رمز SKU أو وصف مختصر',
  },
  {
    key: 'copies',
    headerAr: 'عدد_النسخ',
    headerEn: 'copies',
    required: false,
    example: '4',
    acceptedValues: 'رقم صحيح أكبر من أو يساوي 1',
  },
  {
    key: 'printer',
    headerAr: 'نوع_الطابعة',
    headerEn: 'printer',
    required: false,
    example: 'hp',
    acceptedValues: 'hp أو zebra (يترك فارغاً لاستخدام الإعداد العام)',
  },
  {
    key: 'preset',
    headerAr: 'مقاس_الاستيكر',
    headerEn: 'preset',
    required: false,
    example: 'a4-21',
    acceptedValues: 'a4-21, a4-24-70x37, a4-40, a4-65, z-50x25, z-38x25, z-100x50',
  },
  {
    key: 'subset',
    headerAr: 'نمط_الترميز',
    headerEn: 'subset',
    required: false,
    example: 'auto',
    acceptedValues: 'auto, B, C, A',
  },
  {
    key: 'showTitle',
    headerAr: 'اظهار_الاسم',
    headerEn: 'show_title',
    required: false,
    example: 'نعم',
    acceptedValues: 'نعم / لا (أو yes / no / 1 / 0)',
  },
  {
    key: 'showSubtitle',
    headerAr: 'اظهار_السعر',
    headerEn: 'show_subtitle',
    required: false,
    example: 'نعم',
    acceptedValues: 'نعم / لا (أو yes / no / 1 / 0)',
  },
  {
    key: 'showHumanText',
    headerAr: 'اظهار_الرقم',
    headerEn: 'show_code',
    required: false,
    example: 'نعم',
    acceptedValues: 'نعم / لا (أو yes / no / 1 / 0)',
  },
  {
    key: 'rotation',
    headerAr: 'التدوير',
    headerEn: 'rotation',
    required: false,
    example: '0',
    acceptedValues: '0, 90, 180, 270',
  },
];

export interface ExcelImportResult {
  items: BarcodeLabelItem[];
  configPatch: Partial<PrintConfig>;
  appliedSettingLabels: string[];
  warnings: string[];
  fileName: string;
}

function normalizeHeader(h: string): string {
  return h
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[\s_\-]+/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

function parseBooleanCell(val: unknown): boolean | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const s = String(val).trim().toLowerCase();
  if (['نعم', 'yes', 'true', '1', 'y', 'صح', 'مفعل'].includes(s)) return true;
  if (['لا', 'no', 'false', '0', 'n', 'خطا', 'خطأ', 'معطل'].includes(s)) return false;
  return undefined;
}

function parsePrinterBrand(val: unknown): PrinterBrand | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const s = String(val).trim().toLowerCase();
  if (s.includes('zebra') || s.includes('زيبرا') || s.includes('حراري')) return 'zebra';
  if (s.includes('hp') || s.includes('اتش') || s.includes('a4') || s.includes('ليزر')) return 'hp';
  return undefined;
}

function parseSubset(val: unknown): Code128Subset | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const s = String(val).trim().toUpperCase();
  if (s === 'AUTO' || s === 'تلقائي') return 'auto';
  if (s === 'A' || s === '128A') return 'A';
  if (s === 'B' || s === '128B') return 'B';
  if (s === 'C' || s === '128C') return 'C';
  return undefined;
}

function parseRotation(val: unknown): LabelRotation | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const num = parseInt(String(val).replace(/[^\d]/g, ''), 10);
  if (num === 0 || num === 90 || num === 180 || num === 270) return num;
  return undefined;
}

export function resolvePresetId(raw: unknown, hintBrand?: PrinterBrand): { presetId: string; brand: PrinterBrand } | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const s = String(raw).trim().toLowerCase().replace(/\s+/g, '');

  const hpMatch = HP_A4_PRESETS.find(
    (p) => p.id.toLowerCase() === s || p.id.replace('a4-', '') === s
  );
  if (hpMatch) return { presetId: hpMatch.id, brand: 'hp' };

  const zebraMatch = ZEBRA_PRESETS.find(
    (p) =>
      p.id.toLowerCase() === s ||
      p.id.replace('z-', '') === s ||
      `${p.widthMm}x${p.heightMm}` === s ||
      `${p.widthMm}×${p.heightMm}` === s
  );
  if (zebraMatch) return { presetId: zebraMatch.id, brand: 'zebra' };

  // Match shorthand numbers like "21", "40", "65", "50x25"
  if (['21', '40', '65', '12', '8', '16'].includes(s)) {
    return { presetId: `a4-${s}`, brand: 'hp' };
  }
  if (s === '24') {
    return { presetId: 'a4-24-70x37', brand: 'hp' };
  }
  if (s.includes('70x37') || s.includes('70×37')) return { presetId: 'a4-24-70x37', brand: 'hp' };
  if (s.includes('64x34') || s.includes('64.6')) return { presetId: 'a4-24-64x34', brand: 'hp' };
  if (s.includes('63.5')) return { presetId: 'a4-21', brand: 'hp' };
  if (s.includes('52.5')) return { presetId: 'a4-40', brand: 'hp' };
  if (s.includes('38.1')) return { presetId: 'a4-65', brand: 'hp' };

  if (hintBrand === 'hp') {
    const fallback = HP_A4_PRESETS.find((p) => p.name.includes(s));
    if (fallback) return { presetId: fallback.id, brand: 'hp' };
  }
  if (hintBrand === 'zebra') {
    const fallback = ZEBRA_PRESETS.find((p) => p.name.includes(s));
    if (fallback) return { presetId: fallback.id, brand: 'zebra' };
  }
  return undefined;
}

/**
 * Generates and downloads a real, formatted Standard Excel (.xlsx) Template
 * with 3 sheets: بيانات_الباركود, اعدادات_الطباعة, دليل_المقاسات_والخيارات.
 */
export function downloadStandardExcelTemplate(): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Standard Data & Per-Row Options Table
  const dataHeaders = STANDARD_EXCEL_SCHEMA.map((c) => c.headerAr);
  const sampleRows = [
    ['ZBR-90421', 'تيشيرت قطن مقاس L', '450.00 ج.م', 5, 'zebra', 'z-50x25', 'auto', 'نعم', 'نعم', 'نعم', 0],
    ['ZBR-90422', 'حذاء رياضي كاجوال', '890.00 ج.م', 2, 'zebra', 'z-50x25', 'B', 'نعم', 'نعم', 'نعم', 0],
    ['6221000450128', 'عبوة زيت زيتون بكر', '320.00 ج.م', 4, 'zebra', 'z-38x25', 'C', 'نعم', 'نعم', 'نعم', 0],
    ['PRD-2026-1001', 'قهوة مختصة 250 جم', '185.00 ج.م', 3, 'hp', 'a4-21', 'auto', 'نعم', 'نعم', 'نعم', 0],
    ['PRD-2026-1002', 'شاي أخضر عضوي 100 جم', '95.00 ج.م', 2, 'hp', 'a4-21', 'auto', 'نعم', 'نعم', 'نعم', 0],
  ];

  const wsData = XLSX.utils.aoa_to_sheet([dataHeaders, ...sampleRows]);
  wsData['!cols'] = [
    { wch: 18 },
    { wch: 24 },
    { wch: 16 },
    { wch: 11 },
    { wch: 12 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, wsData, 'بيانات_الباركود');

  // Sheet 2: Global Print Settings Sheet
  const settingsRows = [
    ['الاعداد', 'القيمة', 'الوصف والقيم المسموحة'],
    ['نوع_الطابعة', 'zebra', 'zebra (رول ستيكر - افتراضي) أو hp (ورق A4 - ثانوي)'],
    ['مقاس_Zebra', 'z-50x25', 'z-50x25 | z-38x25 | z-40x30 | z-50x30 | z-57x32 | z-70x40 | z-100x50 | z-100x150'],
    ['مقاس_HP_A4', 'a4-21', 'a4-21 | a4-24-70x37 | a4-24-64x34 | a4-40 | a4-65 | a4-12 | a4-8 | a4-16'],
    ['خانة_البداية_A4', 1, 'رقم الخانة للبدء على ورقة A4 (من 1 إلى عدد ملصقات الورقة)'],
    ['خطوط_القص_A4', 'لا', 'نعم أو لا لإظهار حدود قص متقطعة'],
    ['ازاحة_X_مم', 0, 'تعديل الإزاحة الأفقية بالمليمتر للطابعات HP'],
    ['ازاحة_Y_مم', 0, 'تعديل الإزاحة الرأسية بالمليمتر للطابعات HP'],
    ['دقة_Zebra_DPI', 203, '203 أو 300 أو 600'],
    ['تغميق_Zebra', 16, 'من 0 إلى 30'],
    ['سرعة_Zebra', 4, 'من 2 إلى 6 بوصة/ثانية'],
    ['نوع_ورق_Zebra', 'gap', 'gap (فجوة) | black_mark (علامة سوداء) | continuous (متصل)'],
    ['التنسيق_الالي', 'نعم', 'نعم أو لا'],
    ['حجم_الخط_نسبة', 1, 'من 0.75 إلى 1.35 (الافتراضي 1)'],
  ];
  const wsSettings = XLSX.utils.aoa_to_sheet(settingsRows);
  wsSettings['!cols'] = [{ wch: 20 }, { wch: 16 }, { wch: 62 }];
  XLSX.utils.book_append_sheet(wb, wsSettings, 'اعدادات_الطباعة');

  // Sheet 3: Reference Guide for Preset IDs
  const refRows: (string | number)[][] = [
    ['كود المقاس (لاستخدامه في عمود مقاس_الاستيكر)', 'نوع الطابعة', 'الوصف والمقاس بالمليمتر'],
    ...HP_A4_PRESETS.filter((p) => !p.isCustom).map((p) => [
      p.id,
      'hp',
      `${p.name} — ${p.description}`,
    ]),
    ...ZEBRA_PRESETS.filter((p) => !p.isCustom).map((p) => [
      p.id,
      'zebra',
      `${p.name} — ${p.description}`,
    ]),
  ];
  const wsRef = XLSX.utils.aoa_to_sheet(refRows);
  wsRef['!cols'] = [{ wch: 24 }, { wch: 14 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, wsRef, 'دليل_المقاسات_والخيارات');

  XLSX.writeFile(wb, 'نموذج-باركود-128-القياسي.xlsx');
}

/**
 * Exports current batch items + current settings into an Excel (.xlsx) workbook.
 */
export function exportBatchToExcel(items: BarcodeLabelItem[], config: PrintConfig): void {
  const wb = XLSX.utils.book_new();
  const headers = STANDARD_EXCEL_SCHEMA.map((c) => c.headerAr);

  const rows = items.map((item) => {
    const ov = item.overrides || {};
    const brand = ov.printerBrand ?? config.printerBrand;
    const preset = ov.presetId ?? (brand === 'hp' ? config.hpPresetId : config.zebraPresetId);
    const subset = ov.subset ?? config.subset;
    const showTitle = (ov.showTitle ?? config.showTitle) ? 'نعم' : 'لا';
    const showSubtitle = (ov.showSubtitle ?? config.showSubtitle) ? 'نعم' : 'لا';
    const showHuman = (ov.showHumanText ?? config.showHumanText) ? 'نعم' : 'لا';
    const rot = ov.rotation ?? (brand === 'zebra' ? config.zebraRotation : 0);

    return [
      item.code,
      item.title,
      item.subtitle,
      item.copies,
      brand,
      preset,
      subset,
      showTitle,
      showSubtitle,
      showHuman,
      rot,
    ];
  });

  const wsData = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  wsData['!cols'] = [
    { wch: 18 },
    { wch: 24 },
    { wch: 16 },
    { wch: 11 },
    { wch: 12 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, wsData, 'بيانات_الباركود');

  const settingsRows = [
    ['الاعداد', 'القيمة'],
    ['نوع_الطابعة', config.printerBrand],
    ['مقاس_HP_A4', config.hpPresetId],
    ['مقاس_Zebra', config.zebraPresetId],
    ['خانة_البداية_A4', config.hpStartCell],
    ['خطوط_القص_A4', config.hpShowCutLines ? 'نعم' : 'لا'],
    ['ازاحة_X_مم', config.hpOffsetXMm],
    ['ازاحة_Y_مم', config.hpOffsetYMm],
    ['دقة_Zebra_DPI', config.zebraDpi],
    ['تغميق_Zebra', config.zebraDarkness],
    ['سرعة_Zebra', config.zebraSpeed],
    ['نوع_ورق_Zebra', config.zebraMediaType],
    ['التنسيق_الالي', config.autoFormat ? 'نعم' : 'لا'],
    ['حجم_الخط_نسبة', config.fontSizeScale],
  ];
  const wsSettings = XLSX.utils.aoa_to_sheet(settingsRows);
  wsSettings['!cols'] = [{ wch: 20 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsSettings, 'اعدادات_الطباعة');

  XLSX.writeFile(wb, 'قائمة-طباعة-باركود-128.xlsx');
}

/**
 * Parses an uploaded Excel (.xlsx / .xls) or CSV file, extracting both:
 * 1) Global settings from "اعدادات_الطباعة" / "Settings" sheet if present
 * 2) Sequential data rows with per-row overrides from the Data sheet
 */
export async function parseExcelWorkbook(file: File): Promise<ExcelImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const configPatch: Partial<PrintConfig> = {};
  const appliedSettingLabels: string[] = [];
  const warnings: string[] = [];

  // 1. Check for a Settings sheet first
  const settingsSheetName = wb.SheetNames.find((name) => {
    const n = normalizeHeader(name);
    return n.includes('اعدادات') || n.includes('settings') || n.includes('config');
  });

  if (settingsSheetName) {
    const ws = wb.Sheets[settingsSheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 2) continue;
      const key = normalizeHeader(String(row[0] ?? ''));
      const val = row[1];
      if (!key || val === '' || val === undefined || val === null) continue;

      if (key === 'نوعالطابعه' || key === 'printer' || key === 'printerbrand') {
        const b = parsePrinterBrand(val);
        if (b) {
          configPatch.printerBrand = b;
          appliedSettingLabels.push(`نوع الطابعة: ${b === 'hp' ? 'HP A4' : 'Zebra'}`);
        }
      } else if (key === 'مقاسhpa4' || key === 'hppreset' || key === 'a4preset') {
        const res = resolvePresetId(val, 'hp');
        if (res && res.brand === 'hp') {
          configPatch.hpPresetId = res.presetId;
          appliedSettingLabels.push(`تقسيم A4: ${res.presetId}`);
        }
      } else if (key === 'مقاسzebra' || key === 'zebrapreset') {
        const res = resolvePresetId(val, 'zebra');
        if (res && res.brand === 'zebra') {
          configPatch.zebraPresetId = res.presetId;
          appliedSettingLabels.push(`مقاس زيبرا: ${res.presetId}`);
        }
      } else if (key === 'خانهالبدايهa4' || key === 'startcell') {
        const n = parseInt(String(val), 10);
        if (Number.isFinite(n) && n >= 1) {
          configPatch.hpStartCell = n;
          appliedSettingLabels.push(`خانة البداية: ${n}`);
        }
      } else if (key === 'خطوطالقصa4' || key === 'cutlines') {
        const b = parseBooleanCell(val);
        if (b !== undefined) {
          configPatch.hpShowCutLines = b;
          appliedSettingLabels.push(`خطوط القص: ${b ? 'مفعلة' : 'مخفية'}`);
        }
      } else if (key === 'ازاحهxمم' || key === 'offsetx') {
        const n = parseFloat(String(val));
        if (Number.isFinite(n)) {
          configPatch.hpOffsetXMm = n;
          appliedSettingLabels.push(`إزاحة X: ${n} مم`);
        }
      } else if (key === 'ازاحهyمم' || key === 'offsety') {
        const n = parseFloat(String(val));
        if (Number.isFinite(n)) {
          configPatch.hpOffsetYMm = n;
          appliedSettingLabels.push(`إزاحة Y: ${n} مم`);
        }
      } else if (key === 'دقهzebradpi' || key === 'zebradpi' || key === 'dpi') {
        const n = parseInt(String(val), 10);
        if (n === 203 || n === 300 || n === 600) {
          configPatch.zebraDpi = n as ZebraDpi;
          appliedSettingLabels.push(`دقة زيبرا: ${n} DPI`);
        }
      } else if (key === 'تغميقzebra' || key === 'darkness') {
        const n = parseInt(String(val), 10);
        if (Number.isFinite(n) && n >= 0 && n <= 30) {
          configPatch.zebraDarkness = n;
          appliedSettingLabels.push(`تغميق زيبرا: ${n}`);
        }
      } else if (key === 'سرعهzebra' || key === 'speed') {
        const n = parseInt(String(val), 10);
        if (Number.isFinite(n) && n >= 2 && n <= 6) {
          configPatch.zebraSpeed = n;
          appliedSettingLabels.push(`سرعة زيبرا: ${n} ips`);
        }
      } else if (key === 'نوعورقzebra' || key === 'mediatype') {
        const s = String(val).trim().toLowerCase();
        if (s === 'gap' || s === 'black_mark' || s === 'continuous') {
          configPatch.zebraMediaType = s as ZebraMediaType;
          appliedSettingLabels.push(`حساس زيبرا: ${s}`);
        }
      } else if (key === 'التنسيقالالي' || key === 'autoformat') {
        const b = parseBooleanCell(val);
        if (b !== undefined) {
          configPatch.autoFormat = b;
          appliedSettingLabels.push(`التنسيق الآلي: ${b ? 'مفعل' : 'يدوي'}`);
        }
      } else if (key === 'حجمالخطنسبه' || key === 'fontscale') {
        const n = parseFloat(String(val));
        if (Number.isFinite(n) && n >= 0.6 && n <= 1.5) {
          configPatch.fontSizeScale = n;
          appliedSettingLabels.push(`حجم الخط: ${Math.round(n * 100)}%`);
        }
      }
    }
  }

  // 2. Find primary Data sheet
  const dataSheetName =
    wb.SheetNames.find((name) => {
      const n = normalizeHeader(name);
      return n.includes('بيانات') || n.includes('data') || n.includes('barcodes') || n.includes('sheet1');
    }) ?? wb.SheetNames.find((name) => name !== settingsSheetName) ?? wb.SheetNames[0];

  if (!dataSheetName) {
    return {
      items: [],
      configPatch,
      appliedSettingLabels,
      warnings: ['الملف لا يحتوي على أي ورقة بيانات صالحة.'],
      fileName: file.name,
    };
  }

  const wsData = wb.Sheets[dataSheetName];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(wsData, { header: 1, defval: '' });

  if (rawRows.length === 0) {
    return {
      items: [],
      configPatch,
      appliedSettingLabels,
      warnings: ['ورقة البيانات فارغة.'],
      fileName: file.name,
    };
  }

  // Identify header row vs headerless positional fallback
  const firstRow = Array.isArray(rawRows[0]) ? rawRows[0].map((c) => normalizeHeader(String(c ?? ''))) : [];

  const colMap: Record<string, number> = {};
  const matchers: Record<string, string[]> = {
    code: ['كودالباركود', 'الباركود', 'الكود', 'code', 'barcode', 'sku', 'id'],
    title: ['اسمالصنف', 'الاسم', 'العنوان', 'المنتج', 'title', 'name', 'product', 'item'],
    subtitle: ['السعراوالوصف', 'السعر', 'الوصف', 'subtitle', 'price', 'desc', 'description'],
    copies: ['عددالنسخ', 'النسخ', 'الكميه', 'العدد', 'copies', 'qty', 'quantity', 'count'],
    printer: ['نوعالطابعه', 'الطابعه', 'printer', 'printerbrand', 'brand'],
    preset: ['مقاسالاستيكر', 'المقاس', 'التقسيم', 'preset', 'size', 'label'],
    subset: ['نمطالترميز', 'الترميز', 'subset', 'encoding'],
    showTitle: ['اظهارالاسم', 'عرضالاسم', 'showtitle'],
    showSubtitle: ['اظهارالسعر', 'عرضالسعر', 'showsubtitle', 'showprice'],
    showHumanText: ['اظهارالرقم', 'عرضالرقم', 'showcode', 'showhumantext', 'humantext'],
    rotation: ['التدوير', 'الدوران', 'rotation', 'rotate'],
  };

  firstRow.forEach((cell, idx) => {
    if (!cell) return;
    for (const [key, aliases] of Object.entries(matchers)) {
      if (colMap[key] === undefined && aliases.some((a) => cell === a || cell.includes(a))) {
        colMap[key] = idx;
      }
    }
  });

  const hasHeaderRow = Object.keys(colMap).length >= 1 && colMap.code !== undefined;
  const startRowIdx = hasHeaderRow ? 1 : 0;

  if (!hasHeaderRow) {
    // Fallback positional mapping if user uploaded raw headerless columns
    colMap.code = 0;
    colMap.title = 1;
    colMap.subtitle = 2;
    colMap.copies = 3;
    warnings.push('لم يتم العثور على صف عناوين قياسي — تم استخدام الترتيب الافتراضي للأعمدة (كود، اسم، سعر، نسخ).');
  }

  const items: BarcodeLabelItem[] = [];

  for (let r = startRowIdx; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!Array.isArray(row)) continue;

    const rawCode = row[colMap.code];
    const code = rawCode !== undefined && rawCode !== null ? String(rawCode).trim() : '';
    if (!code) continue;

    const title = colMap.title !== undefined ? String(row[colMap.title] ?? '').trim() : '';
    const subtitle = colMap.subtitle !== undefined ? String(row[colMap.subtitle] ?? '').trim() : '';
    const copiesParsed =
      colMap.copies !== undefined ? parseInt(String(row[colMap.copies] ?? '1'), 10) : 1;
    const copies = Number.isFinite(copiesParsed) && copiesParsed > 0 ? copiesParsed : 1;

    const overrides: LabelItemOverrides = {};
    const rowBrand = colMap.printer !== undefined ? parsePrinterBrand(row[colMap.printer]) : undefined;
    if (rowBrand) overrides.printerBrand = rowBrand;

    if (colMap.preset !== undefined) {
      const resolved = resolvePresetId(row[colMap.preset], rowBrand ?? configPatch.printerBrand);
      if (resolved) {
        overrides.presetId = resolved.presetId;
        if (!overrides.printerBrand) {
          overrides.printerBrand = resolved.brand;
        }
      }
    }

    const rowSubset = colMap.subset !== undefined ? parseSubset(row[colMap.subset]) : undefined;
    if (rowSubset) overrides.subset = rowSubset;

    const rowShowTitle = colMap.showTitle !== undefined ? parseBooleanCell(row[colMap.showTitle]) : undefined;
    if (rowShowTitle !== undefined) overrides.showTitle = rowShowTitle;

    const rowShowSub = colMap.showSubtitle !== undefined ? parseBooleanCell(row[colMap.showSubtitle]) : undefined;
    if (rowShowSub !== undefined) overrides.showSubtitle = rowShowSub;

    const rowShowHuman = colMap.showHumanText !== undefined ? parseBooleanCell(row[colMap.showHumanText]) : undefined;
    if (rowShowHuman !== undefined) overrides.showHumanText = rowShowHuman;

    const rowRot = colMap.rotation !== undefined ? parseRotation(row[colMap.rotation]) : undefined;
    if (rowRot !== undefined) overrides.rotation = rowRot;

    items.push({
      id: `xls-${Date.now()}-${r}`,
      code,
      title,
      subtitle,
      copies,
      overrides: Object.keys(overrides).length > 0 ? overrides : undefined,
      sourceRow: r + 1,
    });
  }

  // If no Settings sheet existed, infer initial global printer/preset from Row 1 if specified
  if (!settingsSheetName && items.length > 0 && items[0].overrides) {
    const firstOv = items[0].overrides;
    if (firstOv.printerBrand) {
      configPatch.printerBrand = firstOv.printerBrand;
      appliedSettingLabels.push(
        `نوع الطابعة (من الصف الأول): ${firstOv.printerBrand === 'hp' ? 'HP A4' : 'Zebra'}`
      );
    }
    if (firstOv.presetId) {
      if ((firstOv.printerBrand ?? configPatch.printerBrand) === 'zebra') {
        configPatch.zebraPresetId = firstOv.presetId;
      } else {
        configPatch.hpPresetId = firstOv.presetId;
      }
      appliedSettingLabels.push(`مقاس الاستيكر (من الصف الأول): ${firstOv.presetId}`);
    }
  }

  return {
    items,
    configPatch,
    appliedSettingLabels,
    warnings,
    fileName: file.name,
  };
}

/**
 * Merges a single item's overrides with the base PrintConfig.
 */
export function resolveItemConfig(baseConfig: PrintConfig, item: BarcodeLabelItem): PrintConfig {
  const ov = item.overrides;
  if (!ov) return baseConfig;

  const brand = ov.printerBrand ?? baseConfig.printerBrand;
  return {
    ...baseConfig,
    printerBrand: brand,
    hpPresetId: brand === 'hp' && ov.presetId ? ov.presetId : baseConfig.hpPresetId,
    zebraPresetId: brand === 'zebra' && ov.presetId ? ov.presetId : baseConfig.zebraPresetId,
    subset: ov.subset ?? baseConfig.subset,
    showTitle: ov.showTitle ?? baseConfig.showTitle,
    showSubtitle: ov.showSubtitle ?? baseConfig.showSubtitle,
    showHumanText: ov.showHumanText ?? baseConfig.showHumanText,
    zebraRotation: ov.rotation ?? baseConfig.zebraRotation,
    fontSizeScale: ov.fontSizeScale ?? baseConfig.fontSizeScale,
    align: ov.align ?? baseConfig.align,
  };
}

/**
 * Groups items sequentially into ordered print stages whenever consecutive rows
 * change printerBrand or presetId, so Excel sheets with mixed printers/sizes execute in exact order.
 */
export function buildSequentialStages(
  items: BarcodeLabelItem[],
  baseConfig: PrintConfig
): SequentialExecutionStage[] {
  if (items.length === 0) return [];

  const stages: SequentialExecutionStage[] = [];

  const getPresetLabel = (brand: PrinterBrand, presetId: string): string => {
    if (brand === 'hp') {
      return HP_A4_PRESETS.find((p) => p.id === presetId)?.name ?? presetId;
    }
    return ZEBRA_PRESETS.find((p) => p.id === presetId)?.name ?? presetId;
  };

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const resolved = resolveItemConfig(baseConfig, item);
    const presetId = resolved.printerBrand === 'hp' ? resolved.hpPresetId : resolved.zebraPresetId;

    const last = stages[stages.length - 1];
    if (last && last.printerBrand === resolved.printerBrand && last.presetId === presetId) {
      last.items.push(item);
      last.totalCopies += Math.max(1, item.copies || 1);
      const firstRow = last.items[0].sourceRow ?? 1;
      const lastRow = item.sourceRow ?? i + 1;
      last.rowRangeLabel = firstRow === lastRow ? `صف ${firstRow}` : `صفوف ${firstRow} – ${lastRow}`;
    } else {
      const rowNum = item.sourceRow ?? i + 1;
      stages.push({
        stageIndex: stages.length + 1,
        printerBrand: resolved.printerBrand,
        presetId,
        presetLabel: getPresetLabel(resolved.printerBrand, presetId),
        items: [item],
        totalCopies: Math.max(1, item.copies || 1),
        rowRangeLabel: `صف ${rowNum}`,
      });
    }
  }

  return stages;
}
