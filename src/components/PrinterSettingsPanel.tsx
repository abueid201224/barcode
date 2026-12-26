import React, { useMemo, useState } from 'react';
import { Printer, Sliders, Download, Copy, Check, RotateCcw } from 'lucide-react';
import type { BarcodeLabelItem, PrintConfig, ZebraDpi, ZebraMediaType, LabelRotation } from '../types/barcode';
import {
  HP_A4_PRESETS,
  ZEBRA_PRESETS,
  getActiveHpGrid,
  getActiveZebraSize,
} from '../data/presets';
import { generateZplBatch, mmToDots } from '../utils/zplGenerator';

interface PrinterSettingsPanelProps {
  config: PrintConfig;
  onChange: (patch: Partial<PrintConfig>) => void;
  printItems: BarcodeLabelItem[];
  onResetDefaults: () => void;
}

export const PrinterSettingsPanel: React.FC<PrinterSettingsPanelProps> = ({
  config,
  onChange,
  printItems,
  onResetDefaults,
}) => {
  const [copiedZpl, setCopiedZpl] = useState(false);

  const hpGrid = useMemo(() => getActiveHpGrid(config), [config]);
  const zebraSize = useMemo(() => getActiveZebraSize(config), [config]);

  const zplOutput = useMemo(() => {
    if (config.printerBrand !== 'zebra') return '';
    return generateZplBatch(printItems, config);
  }, [config, printItems]);

  const handleCopyZpl = async () => {
    try {
      await navigator.clipboard.writeText(zplOutput);
      setCopiedZpl(true);
      setTimeout(() => setCopiedZpl(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadZpl = () => {
    const blob = new Blob([zplOutput], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zebra-code128-${zebraSize.widthMm}x${zebraSize.heightMm}mm.zpl`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Printer Brand Switcher */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Printer className="h-4 w-4 text-blue-700" />
            <span>نوع الطابعة وإعدادات الورق</span>
          </h3>
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
            title="إعادة الإعدادات الافتراضية"
          >
            <RotateCcw className="h-3 w-3" />
            <span>إعادة ضبط</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => onChange({ printerBrand: 'zebra' })}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              config.printerBrand === 'zebra'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            رول ستيكر (Zebra — الافتراضي)
          </button>
          <button
            type="button"
            onClick={() => onChange({ printerBrand: 'hp' })}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              config.printerBrand === 'hp'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ورق A4 (HP — ثانوي)
          </button>
        </div>

        {config.printerBrand === 'hp' ? (
          <div className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                تقسيمات ورق استيكر A4 المشهورة (210 × 297 مم)
              </label>
              <select
                value={config.hpPresetId}
                onChange={(e) => onChange({ hpPresetId: e.target.value, hpStartCell: 1 })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {HP_A4_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-slate-500">{hpGrid.description}</p>
            </div>

            {config.hpPresetId === 'a4-custom' && (
              <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">الأعمدة</label>
                  <input
                    type="number"
                    dir="ltr"
                    min={1}
                    max={10}
                    value={config.hpCustomGrid.cols}
                    onChange={(e) =>
                      onChange({
                        hpCustomGrid: {
                          ...config.hpCustomGrid,
                          cols: Math.max(1, parseInt(e.target.value || '1', 10)),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">الصفوف</label>
                  <input
                    type="number"
                    dir="ltr"
                    min={1}
                    max={25}
                    value={config.hpCustomGrid.rows}
                    onChange={(e) =>
                      onChange({
                        hpCustomGrid: {
                          ...config.hpCustomGrid,
                          rows: Math.max(1, parseInt(e.target.value || '1', 10)),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">عرض الملصق (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    step="0.1"
                    min={15}
                    max={210}
                    value={config.hpCustomGrid.labelWidthMm}
                    onChange={(e) =>
                      onChange({
                        hpCustomGrid: {
                          ...config.hpCustomGrid,
                          labelWidthMm: Math.max(15, parseFloat(e.target.value || '50')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">ارتفاع الملصق (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    step="0.1"
                    min={10}
                    max={297}
                    value={config.hpCustomGrid.labelHeightMm}
                    onChange={(e) =>
                      onChange({
                        hpCustomGrid: {
                          ...config.hpCustomGrid,
                          labelHeightMm: Math.max(10, parseFloat(e.target.value || '25')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">الهامش العلوي (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    step="0.5"
                    min={0}
                    max={50}
                    value={config.hpCustomGrid.marginTopMm}
                    onChange={(e) =>
                      onChange({
                        hpCustomGrid: {
                          ...config.hpCustomGrid,
                          marginTopMm: Math.max(0, parseFloat(e.target.value || '0')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">الهامش الأيسر (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    step="0.5"
                    min={0}
                    max={50}
                    value={config.hpCustomGrid.marginLeftMm}
                    onChange={(e) =>
                      onChange({
                        hpCustomGrid: {
                          ...config.hpCustomGrid,
                          marginLeftMm: Math.max(0, parseFloat(e.target.value || '0')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">فراغ أفقي (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    step="0.5"
                    min={0}
                    max={20}
                    value={config.hpCustomGrid.gapXMm}
                    onChange={(e) =>
                      onChange({
                        hpCustomGrid: {
                          ...config.hpCustomGrid,
                          gapXMm: Math.max(0, parseFloat(e.target.value || '0')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">فراغ رأسي (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    step="0.5"
                    min={0}
                    max={20}
                    value={config.hpCustomGrid.gapYMm}
                    onChange={(e) =>
                      onChange({
                        hpCustomGrid: {
                          ...config.hpCustomGrid,
                          gapYMm: Math.max(0, parseFloat(e.target.value || '0')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
              </div>
            )}

            {/* HP Calibration & Options */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  إزاحة أفقية X (مم)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  step="0.5"
                  min={-10}
                  max={10}
                  value={config.hpOffsetXMm}
                  onChange={(e) => onChange({ hpOffsetXMm: parseFloat(e.target.value || '0') })}
                  className="font-mono-code w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  إزاحة رأسية Y (مم)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  step="0.5"
                  min={-10}
                  max={10}
                  value={config.hpOffsetYMm}
                  onChange={(e) => onChange({ hpOffsetYMm: parseFloat(e.target.value || '0') })}
                  className="font-mono-code w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  البدء من الخانة رقم
                </label>
                <input
                  type="number"
                  dir="ltr"
                  min={1}
                  max={hpGrid.cols * hpGrid.rows}
                  value={config.hpStartCell}
                  onChange={(e) =>
                    onChange({
                      hpStartCell: Math.min(
                        hpGrid.cols * hpGrid.rows,
                        Math.max(1, parseInt(e.target.value || '1', 10))
                      ),
                    })
                  }
                  className="font-mono-code w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">جودة HP DPI</label>
                <select
                  value={config.hpDpiMode}
                  onChange={(e) => onChange({ hpDpiMode: e.target.value as '600' | '1200' })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="600">600 DPI (ليزر قياسي)</option>
                  <option value="1200">1200 DPI (دقة فائقة)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-2.5">
              <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
                <span>تعبئة باقي ورقة A4 بنفس الملصق</span>
                <input
                  type="checkbox"
                  checked={config.hpFillFullSheet}
                  onChange={(e) => onChange({ hpFillFullSheet: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
                <span>إظهار خطوط القص المتقطعة (للورق غير المقسم)</span>
                <input
                  type="checkbox"
                  checked={config.hpShowCutLines}
                  onChange={(e) => onChange({ hpShowCutLines: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
            </div>
          </div>
        ) : (
          /* Zebra Thermal Printer Settings */
          <div className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                مقاسات استيكر زيبرا الحراري المشهورة
              </label>
              <select
                value={config.zebraPresetId}
                onChange={(e) => onChange({ zebraPresetId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {ZEBRA_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-slate-500">{zebraSize.description}</p>
            </div>

            {config.zebraPresetId === 'z-custom' && (
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">العرض (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    min={15}
                    max={150}
                    value={config.zebraCustomSize.widthMm}
                    onChange={(e) =>
                      onChange({
                        zebraCustomSize: {
                          ...config.zebraCustomSize,
                          widthMm: Math.max(15, parseFloat(e.target.value || '50')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">الارتفاع (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    min={10}
                    max={250}
                    value={config.zebraCustomSize.heightMm}
                    onChange={(e) =>
                      onChange({
                        zebraCustomSize: {
                          ...config.zebraCustomSize,
                          heightMm: Math.max(10, parseFloat(e.target.value || '25')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-600">الفجوة (مم)</label>
                  <input
                    type="number"
                    dir="ltr"
                    min={0}
                    max={10}
                    step="0.5"
                    value={config.zebraCustomSize.gapMm}
                    onChange={(e) =>
                      onChange({
                        zebraCustomSize: {
                          ...config.zebraCustomSize,
                          gapMm: Math.max(0, parseFloat(e.target.value || '2')),
                        },
                      })
                    }
                    className="font-mono-code w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">دقة رأس الطباعة</label>
                <select
                  value={config.zebraDpi}
                  onChange={(e) => onChange({ zebraDpi: parseInt(e.target.value, 10) as ZebraDpi })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value={203}>203 DPI (ZD220 / GK420)</option>
                  <option value={300}>300 DPI (ZD420 / ZT230)</option>
                  <option value={600}>600 DPI (دقة عالية)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">نوع الحساس (Media)</label>
                <select
                  value={config.zebraMediaType}
                  onChange={(e) => onChange({ zebraMediaType: e.target.value as ZebraMediaType })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="gap">فجوة بين الملصقات (Gap)</option>
                  <option value="black_mark">علامة سوداء (Black Mark)</option>
                  <option value="continuous">ورق متصل (Continuous)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-700">
                  <span>درجة التغميق (Darkness)</span>
                  <strong className="font-mono-code">{config.zebraDarkness}/30</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={config.zebraDarkness}
                  onChange={(e) => onChange({ zebraDarkness: parseInt(e.target.value, 10) })}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-700">
                  <span>السرعة (ips)</span>
                  <strong className="font-mono-code">{config.zebraSpeed} ips</strong>
                </div>
                <input
                  type="range"
                  min={2}
                  max={6}
                  value={config.zebraSpeed}
                  onChange={(e) => onChange({ zebraSpeed: parseInt(e.target.value, 10) })}
                  className="w-full accent-blue-700"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">تدوير الملصق</label>
              <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
                {([0, 90, 180, 270] as LabelRotation[]).map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => onChange({ zebraRotation: deg })}
                    className={`font-mono-code rounded py-1 text-xs font-medium ${
                      config.zebraRotation === deg
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>

            {/* ZPL II Quick Export Box */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  كود Zebra ZPL II ({mmToDots(zebraSize.widthMm, config.zebraDpi)}×{mmToDots(zebraSize.heightMm, config.zebraDpi)} dots)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyZpl}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {copiedZpl ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedZpl ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadZpl}
                    className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[11px] font-medium text-white hover:bg-slate-800"
                  >
                    <Download className="h-3 w-3" />
                    <span>تحميل .zpl</span>
                  </button>
                </div>
              </div>
              <pre
                dir="ltr"
                className="font-mono-code max-h-28 overflow-auto rounded border border-slate-200 bg-white p-2 text-[10px] leading-relaxed text-slate-700"
              >
                {zplOutput}
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* Auto-Formatting & Visual Density Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Sliders className="h-4 w-4 text-blue-700" />
          <span>التنسيق الآلي وتصميم الملصق</span>
        </h3>

        <div className="space-y-3">
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800">
            <span>تنسيق آلي ذكي حسب مقاس الاستيكر</span>
            <input
              type="checkbox"
              checked={config.autoFormat}
              onChange={(e) => onChange({ autoFormat: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
          </label>

          {!config.autoFormat && (
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3">
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                  <span>ارتفاع الباركود</span>
                  <span className="font-mono-code">{config.barcodeHeightPercent}%</span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={80}
                  value={config.barcodeHeightPercent}
                  onChange={(e) =>
                    onChange({ barcodeHeightPercent: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                  <span>الهوامش الداخلية</span>
                  <span className="font-mono-code">{config.paddingMm} mm</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.5}
                  value={config.paddingMm}
                  onChange={(e) => onChange({ paddingMm: parseFloat(e.target.value) })}
                  className="w-full accent-blue-700"
                />
              </div>
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between text-xs text-slate-700">
              <span>حجم الخطوط والنصوص</span>
              <strong className="font-mono-code">{Math.round(config.fontSizeScale * 100)}%</strong>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={config.fontSizeScale}
              onChange={(e) => onChange({ fontSizeScale: parseFloat(e.target.value) })}
              className="w-full accent-blue-700"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
            <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={config.showTitle}
                onChange={(e) => onChange({ showTitle: e.target.checked })}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>اسم المنتج</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={config.showHumanText}
                onChange={(e) => onChange({ showHumanText: e.target.checked })}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>الرقم أسفله</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
              <input
                type="checkbox"
                checked={config.showSubtitle}
                onChange={(e) => onChange({ showSubtitle: e.target.checked })}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
              />
              <span>السعر/الوصف</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
