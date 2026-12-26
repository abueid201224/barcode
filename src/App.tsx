import { useEffect, useMemo, useState } from 'react';
import { Printer, Sparkles, Plus, Download, Layers, Settings2, HelpCircle, Barcode } from 'lucide-react';
import type {
  BarcodeLabelItem,
  Code128Subset,
  PrintConfig,
  SequentialExecutionStage,
} from './types/barcode';
import { DEFAULT_PRINT_CONFIG, getActiveHpGrid, getActiveZebraSize } from './data/presets';
import { encodeCode128 } from './utils/code128';
import { buildSequentialStages, resolveItemConfig } from './utils/excelHandler';
import { LivePreviewCanvas } from './components/LivePreviewCanvas';
import { PrinterSettingsPanel } from './components/PrinterSettingsPanel';
import { BatchQueuePanel } from './components/BatchQueuePanel';
import { PrintSheetRenderer } from './components/PrintSheetRenderer';
import { WindowsGuidePanel } from './components/WindowsGuidePanel';
import { StartModeSelector } from './components/StartModeSelector';

type ActiveTab = 'editor' | 'batch' | 'settings' | 'guide';

const STORAGE_CONFIG_KEY = 'barcode128_win_config_v2';
const STORAGE_BATCH_KEY = 'barcode128_win_batch_v1';
const STORAGE_ACTIVE_KEY = 'barcode128_win_active_v1';
const SESSION_START_CHOICE_KEY = 'barcode128_session_mode_chosen_v1';

const INITIAL_ACTIVE_ITEM: BarcodeLabelItem = {
  id: 'active-1',
  code: 'PRD-2026-0148',
  title: 'عبوة قهوة مختصة 250 جم',
  subtitle: '185.00 ج.م',
  copies: 1,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('editor');
  const [previewMode, setPreviewMode] = useState<'sheet' | 'single'>('sheet');
  const [zoom, setZoom] = useState<number>(1);
  const [printModeSource, setPrintModeSource] = useState<'single' | 'batch' | 'stage'>('single');
  const [activeSequentialRowIndex, setActiveSequentialRowIndex] = useState<number | null>(null);
  const [activeStageIndex, setActiveStageIndex] = useState<number | null>(null);
  const [startModeChosen, setStartModeChosen] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_START_CHOICE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [config, setConfig] = useState<PrintConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      if (saved) return { ...DEFAULT_PRINT_CONFIG, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PRINT_CONFIG;
  });

  const [activeItem, setActiveItem] = useState<BarcodeLabelItem>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ACTIVE_KEY);
      if (saved) return { ...INITIAL_ACTIVE_ITEM, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return INITIAL_ACTIVE_ITEM;
  });

  const [batchItems, setBatchItems] = useState<BarcodeLabelItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BATCH_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
    } catch {
      // ignore
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(activeItem));
    } catch {
      // ignore
    }
  }, [activeItem]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BATCH_KEY, JSON.stringify(batchItems));
    } catch {
      // ignore
    }
  }, [batchItems]);

  const updateConfig = (patch: Partial<PrintConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleConfirmStartMode = (patch: Partial<PrintConfig>) => {
    updateConfig(patch);
    setStartModeChosen(true);
    try {
      sessionStorage.setItem(SESSION_START_CHOICE_KEY, 'true');
    } catch {
      // ignore
    }
  };

  const handleReopenStartChoice = () => {
    setStartModeChosen(false);
    try {
      sessionStorage.removeItem(SESSION_START_CHOICE_KEY);
    } catch {
      // ignore
    }
  };

  const hpGrid = useMemo(() => getActiveHpGrid(config), [config]);
  const zebraSize = useMemo(() => getActiveZebraSize(config), [config]);
  const encodedCheck = useMemo(
    () => encodeCode128(activeItem.code, config.subset),
    [activeItem.code, config.subset]
  );

  const sequentialStages = useMemo(
    () => buildSequentialStages(batchItems, config),
    [batchItems, config]
  );

  const activeStageItems = useMemo(() => {
    if (activeStageIndex === null) return batchItems;
    const found = sequentialStages.find((s) => s.stageIndex === activeStageIndex);
    return found ? found.items : batchItems;
  }, [activeStageIndex, sequentialStages, batchItems]);

  const itemsForPrint = useMemo(() => {
    if (printModeSource === 'stage' && activeStageItems.length > 0) {
      return activeStageItems;
    }
    if (printModeSource === 'batch' && batchItems.length > 0) {
      return batchItems;
    }
    if (activeTab === 'batch' && batchItems.length > 0) {
      return activeStageIndex !== null ? activeStageItems : batchItems;
    }
    return [activeItem];
  }, [printModeSource, activeStageItems, batchItems, activeTab, activeStageIndex, activeItem]);

  const triggerWindowsPrint = (source: 'single' | 'batch' | 'stage') => {
    setPrintModeSource(source);
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 60);
    });
  };

  const handleActivateStage = (stage: SequentialExecutionStage) => {
    setActiveStageIndex(stage.stageIndex);
    setActiveSequentialRowIndex(null);
    updateConfig({
      printerBrand: stage.printerBrand,
      hpPresetId: stage.printerBrand === 'hp' ? stage.presetId : config.hpPresetId,
      zebraPresetId: stage.printerBrand === 'zebra' ? stage.presetId : config.zebraPresetId,
    });
    if (stage.items.length > 0) {
      setActiveItem(stage.items[0]);
    }
  };

  const handlePrintStage = (stage: SequentialExecutionStage) => {
    handleActivateStage(stage);
    setPrintModeSource('stage');
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 80);
    });
  };

  const handleSelectSequentialRow = (index: number) => {
    const item = batchItems[index];
    if (!item) return;
    setActiveSequentialRowIndex(index);
    setActiveStageIndex(null);
    setActiveItem(item);
    const resolved = resolveItemConfig(config, item);
    updateConfig({
      printerBrand: resolved.printerBrand,
      hpPresetId: resolved.hpPresetId,
      zebraPresetId: resolved.zebraPresetId,
      subset: resolved.subset,
      showTitle: resolved.showTitle,
      showSubtitle: resolved.showSubtitle,
      showHumanText: resolved.showHumanText,
      zebraRotation: resolved.zebraRotation,
    });
  };

  const handleGenerateRandomCode = () => {
    const rand = Math.floor(10000000 + Math.random() * 89999999);
    setActiveItem((prev) => ({ ...prev, code: `SKU-${rand}` }));
  };

  const handleAddToBatch = () => {
    setBatchItems((prev) => [
      ...prev,
      {
        ...activeItem,
        id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      },
    ]);
  };

  const handleDownloadSvg = () => {
    if (!encodedCheck.valid) return;
    const quiet = 10;
    const vbWidth = encodedCheck.totalModules + quiet * 2;
    const rects = encodedCheck.bars
      .map((b) => `<rect x="${quiet + b.x}" y="0" width="${b.width}" height="100" fill="#000000"/>`)
      .join('');
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbWidth} 100" shape-rendering="crispEdges">
  <rect x="0" y="0" width="${vbWidth}" height="100" fill="#ffffff"/>
  ${rects}
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `code128-${encodedCheck.normalizedText}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="no-print min-h-screen bg-slate-50 text-slate-900">
        {/* 3-Zone Top Bar Contract */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3 sm:px-6">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('editor');
                setStartModeChosen(false);
              }}
              className="flex items-center gap-2 text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              <Barcode className="h-5 w-5 text-blue-700" />
              <span>باركود 128</span>
            </button>

            {/* Zone 2: Clean Single-Line Nav Links */}
            <nav className="flex items-center gap-5 overflow-x-auto text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('editor');
                  setStartModeChosen(true);
                }}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'editor' && startModeChosen
                    ? 'border-blue-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                محرر الملصق
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('batch');
                  setStartModeChosen(true);
                }}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'batch' && startModeChosen
                    ? 'border-blue-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                الإكسيل والقائمة المجمعة ({batchItems.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('settings');
                  setStartModeChosen(true);
                }}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'settings' && startModeChosen
                    ? 'border-blue-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                إعدادات الرول و A4
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('guide');
                  setStartModeChosen(true);
                }}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'guide' && startModeChosen
                    ? 'border-blue-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                دليل ويندوز
              </button>
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() =>
                  triggerWindowsPrint(
                    activeTab === 'batch' && batchItems.length > 0
                      ? activeStageIndex !== null
                        ? 'stage'
                        : 'batch'
                      : 'single'
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Printer className="h-4 w-4" />
                <span>طباعة فورية</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
          {!startModeChosen ? (
            <StartModeSelector
              config={config}
              onConfirmStart={handleConfirmStartMode}
            />
          ) : (
            <>
          {/* Active Printer Context Strip */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900">
                {config.printerBrand === 'zebra' ? 'رول ستيكر الطباعة (Zebra)' : 'ورق ملصقات A4 (HP)'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {config.printerBrand === 'hp'
                  ? hpGrid.name
                  : `${zebraSize.name} (${config.zebraDpi} DPI)`}
              </span>
              <span aria-hidden="true">·</span>
              <span>التنسيق الآلي: {config.autoFormat ? 'مفعّل' : 'يدوي'}</span>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleReopenStartChoice}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                اختيار وضع البدء
              </button>
              <button
                type="button"
                onClick={() =>
                  updateConfig({
                    printerBrand: config.printerBrand === 'hp' ? 'zebra' : 'hp',
                  })
                }
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                التبديل إلى {config.printerBrand === 'zebra' ? 'ورق A4 (ثانوي)' : 'رول الاستيكر (الافتراضي)'}
              </button>
            </div>
          </div>

          {activeTab === 'editor' && (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              {/* Right Sidebar: Content + Printer Controls (4 cols on lg) */}
              <div className="space-y-4 lg:col-span-4">
                {/* Barcode Data Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">بيانات باركود Code 128</h2>
                    <button
                      type="button"
                      onClick={handleGenerateRandomCode}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>توليد كود</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        قيمة الباركود (أرقام أو إنجليزية)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={activeItem.code}
                        onChange={(e) =>
                          setActiveItem((prev) => ({ ...prev, code: e.target.value }))
                        }
                        placeholder="مثال: PRD-2026-0148"
                        className={`font-mono-code w-full rounded-lg border px-3 py-2 text-sm font-semibold focus:outline-none ${
                          encodedCheck.valid
                            ? 'border-slate-300 bg-white text-slate-900 focus:border-blue-600'
                            : 'border-red-400 bg-red-50 text-red-800'
                        }`}
                      />
                      {!encodedCheck.valid && (
                        <p className="mt-1 text-[11px] font-medium text-red-600">
                          {encodedCheck.error}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          نمط الترميز (Subset)
                        </label>
                        <select
                          value={config.subset}
                          onChange={(e) =>
                            updateConfig({ subset: e.target.value as Code128Subset })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
                        >
                          <option value="auto">تلقائي (Auto الأفضل)</option>
                          <option value="B">Code 128B (نصوص وأرقام)</option>
                          <option value="C">Code 128C (أرقام مضغوطة)</option>
                          <option value="A">Code 128A (أحرف كبيرة)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          عدد النسخ
                        </label>
                        <input
                          type="number"
                          dir="ltr"
                          min={1}
                          max={200}
                          value={activeItem.copies}
                          onChange={(e) =>
                            setActiveItem((prev) => ({
                              ...prev,
                              copies: Math.max(1, parseInt(e.target.value || '1', 10)),
                            }))
                          }
                          className="font-mono-code w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        اسم الصنف / العنوان العلوي (يدعم العربية)
                      </label>
                      <input
                        type="text"
                        value={activeItem.title}
                        onChange={(e) =>
                          setActiveItem((prev) => ({ ...prev, title: e.target.value }))
                        }
                        placeholder="مثال: قميص قطن رجالي"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        السعر أو الوصف السفلي
                      </label>
                      <input
                        type="text"
                        value={activeItem.subtitle}
                        onChange={(e) =>
                          setActiveItem((prev) => ({ ...prev, subtitle: e.target.value }))
                        }
                        placeholder="مثال: 185.00 ج.م"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    {/* Quick Actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleAddToBatch}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5 text-blue-700" />
                        <span>أضف للقائمة المجمعة</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadSvg}
                        disabled={!encodedCheck.valid}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                        title="تحميل الباركود بصيغة SVG عالية الدقة"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>SVG</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Printer & Preset Configuration */}
                <PrinterSettingsPanel
                  config={config}
                  onChange={updateConfig}
                  printItems={[activeItem]}
                  onResetDefaults={() => setConfig(DEFAULT_PRINT_CONFIG)}
                />
              </div>

              {/* Left/Center Live Interactive Preview (8 cols on lg) */}
              <div className="lg:col-span-8 lg:sticky lg:top-20">
                <LivePreviewCanvas
                  activeItem={activeItem}
                  batchItems={batchItems}
                  useBatchInPreview={false}
                  config={config}
                  previewMode={previewMode}
                  onPreviewModeChange={setPreviewMode}
                  zoom={zoom}
                  onZoomChange={setZoom}
                  onSelectHpStartCell={(cellIndex) => updateConfig({ hpStartCell: cellIndex })}
                />
              </div>
            </div>
          )}

          {activeTab === 'batch' && (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <BatchQueuePanel
                  items={batchItems}
                  activeItem={activeItem}
                  config={config}
                  activeSequentialRowIndex={activeSequentialRowIndex}
                  activeStageIndex={activeStageIndex}
                  onAddCurrent={handleAddToBatch}
                  onUpdateItems={(nextItems) => {
                    setBatchItems(nextItems);
                    setActiveStageIndex(null);
                  }}
                  onApplyConfigPatch={updateConfig}
                  onSelectForEdit={(item, idx) => {
                    handleSelectSequentialRow(idx);
                    setActiveItem(item);
                    setActiveTab('editor');
                  }}
                  onSelectSequentialRow={handleSelectSequentialRow}
                  onActivateStage={handleActivateStage}
                  onPrintStage={handlePrintStage}
                  onPrintBatch={() => {
                    setActiveStageIndex(null);
                    triggerWindowsPrint('batch');
                  }}
                />
              </div>
              <div className="lg:col-span-5 lg:sticky lg:top-20">
                <LivePreviewCanvas
                  activeItem={activeItem}
                  batchItems={activeStageIndex !== null ? activeStageItems : batchItems}
                  useBatchInPreview={activeSequentialRowIndex === null}
                  config={config}
                  previewMode={activeSequentialRowIndex !== null ? 'single' : previewMode}
                  onPreviewModeChange={(mode) => {
                    setActiveSequentialRowIndex(null);
                    setPreviewMode(mode);
                  }}
                  zoom={zoom}
                  onZoomChange={setZoom}
                  onSelectHpStartCell={(cellIndex) => updateConfig({ hpStartCell: cellIndex })}
                />
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="mx-auto max-w-3xl space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Settings2 className="h-5 w-5 text-blue-700" />
                <span>إعدادات الطابعات وتقسيمات الملصقات</span>
              </div>
              <PrinterSettingsPanel
                config={config}
                onChange={updateConfig}
                printItems={batchItems.length > 0 ? batchItems : [activeItem]}
                onResetDefaults={() => setConfig(DEFAULT_PRINT_CONFIG)}
              />
            </div>
          )}

          {activeTab === 'guide' && (
            <div className="mx-auto max-w-4xl space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <HelpCircle className="h-5 w-5 text-blue-700" />
                <span>تعليمات الطباعة على نظام ويندوز</span>
              </div>
              <WindowsGuidePanel
                config={config}
                onTriggerPrint={() =>
                  triggerWindowsPrint(batchItems.length > 0 ? 'batch' : 'single')
                }
              />
            </div>
          )}
            </>
          )}
        </main>

        {/* Quiet Minimal Footer */}
        <footer className="mt-8 border-t border-slate-200 bg-white py-4">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6">
            <span>باركود 128 — يدعم معيار ISO/IEC 15417 (Code 128 Auto / A / B / C)</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('batch');
                  setStartModeChosen(true);
                }}
                className="inline-flex items-center gap-1 hover:text-slate-900"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>رفع الإكسيل والقائمة المجمعة</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('guide');
                  setStartModeChosen(true);
                }}
                className="hover:text-slate-900"
              >
                إعداد طابعة Zebra و HP على ويندوز
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Dedicated Millimeter-Exact Print Root */}
      <PrintSheetRenderer items={itemsForPrint} config={config} />
    </>
  );
}
