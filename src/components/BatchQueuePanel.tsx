import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  ListOrdered,
  Upload,
  Printer,
  FileSpreadsheet,
  Download,
  Table2,
  Play,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type {
  BarcodeLabelItem,
  Code128Subset,
  LabelRotation,
  PrintConfig,
  SequentialExecutionStage,
} from '../types/barcode';
import { HP_A4_PRESETS, ZEBRA_PRESETS } from '../data/presets';
import { encodeCode128 } from '../utils/code128';
import {
  STANDARD_EXCEL_SCHEMA,
  buildSequentialStages,
  downloadStandardExcelTemplate,
  exportBatchToExcel,
  parseExcelWorkbook,
  resolveItemConfig,
  type ExcelImportResult,
} from '../utils/excelHandler';
import { generateZplBatch } from '../utils/zplGenerator';

interface BatchQueuePanelProps {
  items: BarcodeLabelItem[];
  activeItem: BarcodeLabelItem;
  config: PrintConfig;
  activeSequentialRowIndex: number | null;
  activeStageIndex: number | null;
  onAddCurrent: () => void;
  onUpdateItems: (items: BarcodeLabelItem[]) => void;
  onApplyConfigPatch: (patch: Partial<PrintConfig>) => void;
  onSelectForEdit: (item: BarcodeLabelItem, index: number) => void;
  onSelectSequentialRow: (index: number) => void;
  onActivateStage: (stage: SequentialExecutionStage) => void;
  onPrintStage: (stage: SequentialExecutionStage) => void;
  onPrintBatch: () => void;
}

export const BatchQueuePanel: React.FC<BatchQueuePanelProps> = ({
  items,
  activeItem,
  config,
  activeSequentialRowIndex,
  activeStageIndex,
  onAddCurrent,
  onUpdateItems,
  onApplyConfigPatch,
  onSelectForEdit,
  onSelectSequentialRow,
  onActivateStage,
  onPrintStage,
  onPrintBatch,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [serialPrefix, setSerialPrefix] = useState('PRD-');
  const [serialStart, setSerialStart] = useState(1001);
  const [serialCount, setSerialCount] = useState(10);
  const [serialTitle, setSerialTitle] = useState('منتج تجاري');
  const [serialPrice, setSerialPrice] = useState('95.00 ج.م');
  const [showSerialForm, setShowSerialForm] = useState(false);

  const [csvInput, setCsvInput] = useState('');
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [showSchemaTable, setShowSchemaTable] = useState(false);
  const [replaceOnUpload, setReplaceOnUpload] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [importStatus, setImportStatus] = useState<ExcelImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const totalCopies = items.reduce((acc, it) => acc + Math.max(1, it.copies), 0);
  const sequentialStages = useMemo(
    () => buildSequentialStages(items, config),
    [items, config]
  );

  const handleExcelFile = async (file: File) => {
    setImportError(null);
    try {
      const result = await parseExcelWorkbook(file);
      if (result.items.length === 0) {
        setImportError('لم يتم العثور على صفوف صالحة تحتوي على كود باركود في الملف المرفوع.');
        return;
      }

      if (Object.keys(result.configPatch).length > 0) {
        onApplyConfigPatch(result.configPatch);
      }

      const nextItems = replaceOnUpload ? result.items : [...items, ...result.items];
      onUpdateItems(nextItems);
      setImportStatus(result);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? `تعذر قراءة ملف الإكسيل: ${err.message}`
          : 'حدث خطأ أثناء قراءة ملف الإكسيل.'
      );
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleExcelFile(file);
    }
    e.target.value = '';
  };

  const handleGenerateSerial = () => {
    const count = Math.max(1, Math.min(200, serialCount));
    const generated: BarcodeLabelItem[] = [];
    for (let i = 0; i < count; i++) {
      const num = serialStart + i;
      generated.push({
        id: `ser-${Date.now()}-${i}`,
        code: `${serialPrefix}${num}`,
        title: serialTitle,
        subtitle: serialPrice,
        copies: 1,
      });
    }
    onUpdateItems([...items, ...generated]);
    setShowSerialForm(false);
  };

  const handleImportCsv = () => {
    const lines = csvInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed: BarcodeLabelItem[] = [];
    lines.forEach((line, idx) => {
      const parts = line.includes('\t')
        ? line.split('\t')
        : line.includes(';')
          ? line.split(';')
          : line.split(',');

      const code = (parts[0] || '').trim();
      if (!code) return;
      const title = (parts[1] || '').trim();
      const subtitle = (parts[2] || '').trim();
      const copiesRaw = parseInt((parts[3] || '1').trim(), 10);
      const copies = Number.isFinite(copiesRaw) && copiesRaw > 0 ? copiesRaw : 1;

      parsed.push({
        id: `csv-${Date.now()}-${idx}`,
        code,
        title,
        subtitle,
        copies,
      });
    });

    if (parsed.length > 0) {
      onUpdateItems([...items, ...parsed]);
      setCsvInput('');
      setShowCsvImport(false);
    }
  };

  const updateRow = (id: string, patch: Partial<BarcodeLabelItem>) => {
    onUpdateItems(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const updateRowOverride = (
    id: string,
    overridePatch: Partial<NonNullable<BarcodeLabelItem['overrides']>>
  ) => {
    onUpdateItems(
      items.map((it) => {
        if (it.id !== id) return it;
        const merged = { ...(it.overrides || {}), ...overridePatch };
        return { ...it, overrides: merged };
      })
    );
  };

  const removeRow = (id: string) => {
    onUpdateItems(items.filter((it) => it.id !== id));
  };

  const handleDownloadStageZpl = (stage: SequentialExecutionStage) => {
    const stageConfig: PrintConfig = {
      ...config,
      printerBrand: 'zebra',
      zebraPresetId: stage.presetId,
    };
    const zpl = generateZplBatch(stage.items, stageConfig);
    const blob = new Blob([zpl], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stage-${stage.stageIndex}-${stage.presetId}.zpl`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const currentStepIdx = activeSequentialRowIndex ?? 0;

  return (
    <div className="space-y-4">
      {/* Excel Upload & Standard Template Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              <span>رفع بيانات الإكسيل والتنفيذ بالتتابع</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              ارفع ملف <span className="font-mono-code">.xlsx / .xls / .csv</span> ليتم تحديث إعدادات الطباعة وتنفيذ كل صف أو مرحلة بالتتابع تلقائياً.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadStandardExcelTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تحميل نموذج إكسيل قياسي (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSchemaTable((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Table2 className="h-3.5 w-3.5 text-slate-600" />
              <span>{showSchemaTable ? 'إخفاء الجدول القياسي' : 'تصميم الجدول القياسي'}</span>
            </button>

            {items.length > 0 && (
              <button
                type="button"
                onClick={() => exportBatchToExcel(items, config)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-blue-700" />
                <span>تصدير Excel</span>
              </button>
            )}
          </div>
        </div>

        {/* File Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void handleExcelFile(dropped);
          }}
          className={`mt-4 flex flex-col items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-4 transition-colors sm:flex-row ${
            isDragging
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileInputChange}
            className="hidden"
          />

          <div className="flex items-center gap-3 text-right">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-emerald-700">
              <Upload className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">
                اسحب ملف الإكسيل وأفلته هنا أو اضغط للاختيار من جهازك
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                يدعم شيت <span className="font-mono-code">بيانات_الباركود</span> وشيت{' '}
                <span className="font-mono-code">اعدادات_الطباعة</span> لتحديث الطابعة والمقاس والترميز تلقائياً.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-700">
              <input
                type="checkbox"
                checked={replaceOnUpload}
                onChange={(e) => setReplaceOnUpload(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>استبدال القائمة الحالية</span>
            </label>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              اختيار ملف Excel / CSV
            </button>
          </div>
        </div>

        {/* Import Result / Error Banner */}
        {importError && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{importError}</span>
          </div>
        )}

        {importStatus && (
          <div className="mt-3 space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span>
                  تم استيراد {importStatus.items.length} صفاً من الملف ({importStatus.fileName})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setImportStatus(null)}
                className="text-[11px] font-medium text-emerald-800 hover:underline"
              >
                إخفاء التنبيه
              </button>
            </div>
            {importStatus.appliedSettingLabels.length > 0 && (
              <div className="text-[11px] text-emerald-900">
                <strong>الإعدادات المعدّلة تلقائياً من الإكسيل:</strong>{' '}
                {importStatus.appliedSettingLabels.join(' · ')}
              </div>
            )}
            {importStatus.warnings.map((w, idx) => (
              <div key={idx} className="text-[11px] text-amber-800">
                • {w}
              </div>
            ))}
          </div>
        )}

        {/* Standard Excel Schema Specification Table */}
        {showSchemaTable && (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-xs font-bold text-slate-900">
                هيكل جدول الإكسيل القياسي (الأعمدة المطلوبة والاختيارية)
              </span>
              <span className="text-[11px] text-slate-500">
                يحتوي الملف النموذجي أيضاً على ورقة ثانية باسم «اعدادات_الطباعة» لضبط الطابعة والمقاس العام
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                    <th className="px-3 py-2 font-semibold">اسم العمود (عربي)</th>
                    <th className="px-3 py-2 font-semibold">البديل الإنجليزي</th>
                    <th className="px-3 py-2 font-semibold">الأهمية</th>
                    <th className="px-3 py-2 font-semibold">مثال</th>
                    <th className="px-3 py-2 font-semibold">القيم المدعومة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {STANDARD_EXCEL_SCHEMA.map((col) => (
                    <tr key={col.key}>
                      <td className="font-mono-code px-3 py-1.5 font-semibold text-slate-900">
                        {col.headerAr}
                      </td>
                      <td className="font-mono-code px-3 py-1.5 text-slate-600">{col.headerEn}</td>
                      <td className="px-3 py-1.5">
                        <span className={col.required ? 'font-bold text-blue-700' : 'text-slate-500'}>
                          {col.required ? 'إلزامي' : 'اختياري'}
                        </span>
                      </td>
                      <td className="font-mono-code px-3 py-1.5 text-slate-800">{col.example}</td>
                      <td className="px-3 py-1.5 text-slate-600">{col.acceptedValues}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Sequential Execution Controller (Visible whenever items exist) */}
      {items.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Play className="h-4 w-4 text-blue-700" />
                <span>التنفيذ بالتتابع حسب شيت الإكسيل وجدول البيانات</span>
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                ينقسم الجدول إلى {sequentialStages.length} مرحلة متتابعة حسب نوع الطابعة والمقاس، مع تطبيق خيارات كل صف على حدة.
              </p>
            </div>

            {/* Row-by-row Sequential Stepper */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onSelectSequentialRow(Math.max(0, currentStepIdx - 1))
                }
                disabled={currentStepIdx <= 0 && activeSequentialRowIndex !== null}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
                <span>الصف السابق</span>
              </button>
              <span className="font-mono-code px-2 text-xs font-semibold text-slate-700">
                صف {(activeSequentialRowIndex ?? 0) + 1} / {items.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  onSelectSequentialRow(
                    activeSequentialRowIndex === null
                      ? 0
                      : Math.min(items.length - 1, activeSequentialRowIndex + 1)
                  )
                }
                disabled={
                  activeSequentialRowIndex !== null &&
                  activeSequentialRowIndex >= items.length - 1
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <span>الصف التالي</span>
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {sequentialStages.map((stage) => {
              const isCurrentStage = activeStageIndex === stage.stageIndex;
              return (
                <div
                  key={stage.stageIndex}
                  className={`flex flex-col justify-between gap-2.5 rounded-lg border p-3 transition-colors ${
                    isCurrentStage
                      ? 'border-blue-600 bg-blue-50/40'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        المرحلة {stage.stageIndex}: {stage.printerBrand === 'hp' ? 'طابعة HP (A4)' : 'طابعة Zebra (حراري)'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600">
                        {stage.presetLabel}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {stage.rowRangeLabel} · <strong className="font-mono-code text-slate-800">{stage.totalCopies}</strong> ملصق ({stage.items.length} أصناف)
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onActivateStage(stage)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        isCurrentStage
                          ? 'border-blue-700 bg-blue-700 text-white'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {isCurrentStage ? 'قيد المعاينة' : 'تطبيق ومعاينة'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onPrintStage(stage)}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      <Printer className="h-3 w-3" />
                      <span>طباعة المرحلة</span>
                    </button>

                    {stage.printerBrand === 'zebra' && (
                      <button
                        type="button"
                        onClick={() => handleDownloadStageZpl(stage)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        <Download className="h-3 w-3" />
                        <span>ZPL</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Batch Data Table Card */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">جدول بيانات الطباعة المجمعة</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              عدّل بيانات أي صف أو خيارات طباعته (الطابعة، المقاس، الترميز، التدوير) ليتم تنفيذها بالتتابع.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAddCurrent}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-blue-600" />
              <span>إضافة الملصق الحالي ({activeItem.code || '—'})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowSerialForm((v) => !v);
                setShowCsvImport(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ListOrdered className="h-3.5 w-3.5 text-slate-600" />
              <span>توليد أرقام متسلسلة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCsvImport((v) => !v);
                setShowSerialForm(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5 text-slate-600" />
              <span>لصق نص من Excel</span>
            </button>

            {items.length > 0 && (
              <button
                type="button"
                onClick={onPrintBatch}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>طباعة الكل ({totalCopies} ملصق)</span>
              </button>
            )}
          </div>
        </div>

        {/* Serial Number Generator Drawer */}
        {showSerialForm && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 text-xs font-bold text-slate-800">توليد باركود متسلسل تلقائي</div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs text-slate-600">البادئة (Prefix)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={serialPrefix}
                  onChange={(e) => setSerialPrefix(e.target.value)}
                  className="font-mono-code w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">رقم البداية</label>
                <input
                  type="number"
                  dir="ltr"
                  value={serialStart}
                  onChange={(e) => setSerialStart(parseInt(e.target.value || '1', 10))}
                  className="font-mono-code w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">عدد الملصقات</label>
                <input
                  type="number"
                  dir="ltr"
                  min={1}
                  max={200}
                  value={serialCount}
                  onChange={(e) => setSerialCount(parseInt(e.target.value || '1', 10))}
                  className="font-mono-code w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">اسم الصنف</label>
                <input
                  type="text"
                  value={serialTitle}
                  onChange={(e) => setSerialTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-600">السعر / الوصف</label>
                <input
                  type="text"
                  value={serialPrice}
                  onChange={(e) => setSerialPrice(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSerialForm(false)}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/60"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleGenerateSerial}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                إنشاء وإضافة للقائمة
              </button>
            </div>
          </div>
        )}

        {/* Quick Text Paste Drawer */}
        {showCsvImport && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="mb-1.5 text-xs font-bold text-slate-800">
              لصق سريع من Excel أو CSV
            </div>
            <p className="mb-2 text-xs text-slate-600">
              انسخ الصفوف من Excel والصقها هنا بالترتيب: <span className="font-mono-code">كود الباركود , اسم الصنف , السعر , الكمية</span>.
            </p>
            <textarea
              rows={4}
              dir="ltr"
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              placeholder={`SKU-10421, سماعة بلوتوث برو, 450 EGP, 5\nSKU-10422, كابل شحن سريع, 120 EGP, 10`}
              className="font-mono-code w-full rounded-md border border-slate-300 bg-white p-2.5 text-xs"
            />
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsvImport(false)}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/60"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleImportCsv}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                استيراد الصفوف
              </button>
            </div>
          </div>
        )}

        {/* High-density Editable Data Table with Per-Row Option Overrides */}
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/50 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">قائمة الطباعة المجمعة فارغة حالياً</p>
            <p className="mt-1 text-xs text-slate-500">
              ارفع ملف إكسيل، أو حمّل النموذج القياسي، أو أضف الملصق الحالي للبدء بالتنفيذ المتتابع.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>رفع ملف إكسيل</span>
              </button>
              <button
                type="button"
                onClick={onAddCurrent}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة الملصق الحالي</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-2.5 py-2.5 font-semibold">#</th>
                  <th className="px-2.5 py-2.5 font-semibold">كود الباركود</th>
                  <th className="px-2.5 py-2.5 font-semibold">اسم الصنف</th>
                  <th className="px-2.5 py-2.5 font-semibold">السعر / الوصف</th>
                  <th className="px-2.5 py-2.5 font-semibold text-center">النسخ</th>
                  <th className="px-2.5 py-2.5 font-semibold">خيارات الصف (الطابعة / المقاس / الترميز)</th>
                  <th className="px-2.5 py-2.5 font-semibold text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((row, idx) => {
                  const resolved = resolveItemConfig(config, row);
                  const check = encodeCode128(row.code, resolved.subset);
                  const isActiveRow = activeSequentialRowIndex === idx;
                  const presetList =
                    resolved.printerBrand === 'hp' ? HP_A4_PRESETS : ZEBRA_PRESETS;
                  const activePresetValue =
                    row.overrides?.presetId ??
                    (resolved.printerBrand === 'hp'
                      ? resolved.hpPresetId
                      : resolved.zebraPresetId);

                  return (
                    <tr
                      key={row.id}
                      className={
                        isActiveRow ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'
                      }
                    >
                      <td className="font-mono-code px-2.5 py-2 text-slate-500">
                        <button
                          type="button"
                          onClick={() => onSelectSequentialRow(idx)}
                          title="تفعيل هذا الصف ومعاينة إعداداته"
                          className={`rounded px-1.5 py-0.5 font-semibold ${
                            isActiveRow
                              ? 'bg-blue-700 text-white'
                              : 'hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          dir="ltr"
                          value={row.code}
                          onChange={(e) => updateRow(row.id, { code: e.target.value })}
                          className={`font-mono-code w-32 rounded border px-2 py-1 text-xs ${
                            check.valid
                              ? 'border-slate-200 bg-white text-slate-900'
                              : 'border-red-300 bg-red-50 text-red-700'
                          }`}
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={row.title}
                          onChange={(e) => updateRow(row.id, { title: e.target.value })}
                          placeholder="بدون عنوان"
                          className="w-36 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={row.subtitle}
                          onChange={(e) => updateRow(row.id, { subtitle: e.target.value })}
                          placeholder="السعر"
                          className="w-24 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 tabular-nums"
                        />
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        <input
                          type="number"
                          dir="ltr"
                          min={1}
                          max={200}
                          value={row.copies}
                          onChange={(e) =>
                            updateRow(row.id, {
                              copies: Math.max(1, parseInt(e.target.value || '1', 10)),
                            })
                          }
                          className="font-mono-code w-14 rounded border border-slate-200 bg-white px-1.5 py-1 text-center text-xs"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <select
                            value={row.overrides?.printerBrand ?? resolved.printerBrand}
                            onChange={(e) => {
                              const nextBrand = e.target.value as 'hp' | 'zebra';
                              updateRowOverride(row.id, {
                                printerBrand: nextBrand,
                                presetId:
                                  nextBrand === 'hp' ? config.hpPresetId : config.zebraPresetId,
                              });
                            }}
                            className="rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-800"
                            title="نوع الطابعة لهذا الصف"
                          >
                            <option value="hp">HP A4</option>
                            <option value="zebra">Zebra</option>
                          </select>

                          <select
                            value={activePresetValue}
                            onChange={(e) =>
                              updateRowOverride(row.id, { presetId: e.target.value })
                            }
                            className="max-w-[130px] truncate rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] text-slate-800"
                            title="مقاس الاستيكر لهذا الصف"
                          >
                            {presetList
                              .filter((p) => !p.isCustom)
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.id}
                                </option>
                              ))}
                          </select>

                          <select
                            value={row.overrides?.subset ?? resolved.subset}
                            onChange={(e) =>
                              updateRowOverride(row.id, {
                                subset: e.target.value as Code128Subset,
                              })
                            }
                            className="font-mono-code rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] text-slate-800"
                            title="نمط الترميز"
                          >
                            <option value="auto">Auto</option>
                            <option value="B">128B</option>
                            <option value="C">128C</option>
                            <option value="A">128A</option>
                          </select>

                          <select
                            value={
                              row.overrides?.rotation ??
                              (resolved.printerBrand === 'zebra' ? resolved.zebraRotation : 0)
                            }
                            onChange={(e) =>
                              updateRowOverride(row.id, {
                                rotation: parseInt(e.target.value, 10) as LabelRotation,
                              })
                            }
                            className="font-mono-code rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] text-slate-800"
                            title="تدوير الملصق"
                          >
                            <option value={0}>0°</option>
                            <option value={90}>90°</option>
                            <option value={180}>180°</option>
                            <option value={270}>270°</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-2.5 py-2">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectForEdit(row, idx)}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                            title="تعديل في المحرر"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateItems([
                                ...items,
                                { ...row, id: `dup-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
                              ])
                            }
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="تكرار"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRow(row.id)}
                            className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="حذف"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-600">
              <span>
                إجمالي الأصناف: <strong className="font-mono-code text-slate-900">{items.length}</strong> · إجمالي الملصقات:{' '}
                <strong className="font-mono-code text-slate-900">{totalCopies}</strong>
              </span>
              <button
                type="button"
                onClick={() => onUpdateItems([])}
                className="text-xs font-medium text-red-600 hover:text-red-700"
              >
                مسح القائمة بالكامل
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
