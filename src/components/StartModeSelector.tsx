import React, { useState } from 'react';
import { Printer, Layers, ArrowLeft, CheckCircle2 } from 'lucide-react';
import type { PrintConfig, PrinterBrand, ZebraDpi } from '../types/barcode';
import { HP_A4_PRESETS, ZEBRA_PRESETS } from '../data/presets';

interface StartModeSelectorProps {
  config: PrintConfig;
  onConfirmStart: (patch: Partial<PrintConfig>) => void;
}

export const StartModeSelector: React.FC<StartModeSelectorProps> = ({
  config,
  onConfirmStart,
}) => {
  const [selectedBrand, setSelectedBrand] = useState<PrinterBrand>('zebra');
  const [selectedZebraPreset, setSelectedZebraPreset] = useState<string>(config.zebraPresetId);
  const [selectedZebraDpi, setSelectedZebraDpi] = useState<ZebraDpi>(config.zebraDpi);
  const [selectedHpPreset, setSelectedHpPreset] = useState<string>(config.hpPresetId);

  const handleStartWithRoll = () => {
    onConfirmStart({
      printerBrand: 'zebra',
      zebraPresetId: selectedZebraPreset,
      zebraDpi: selectedZebraDpi,
    });
  };

  const handleStartWithA4 = () => {
    onConfirmStart({
      printerBrand: 'hp',
      hpPresetId: selectedHpPreset,
    });
  };

  return (
    <div className="mx-auto max-w-4xl py-6 sm:py-10">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          اختر طريقة طباعة الباركود للبدء
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          رول الاستيكر الحراري مضبوط كخيار افتراضي للطباعة السريعة، ويمكنك التحويل إلى ورق A4 المقسم كخيار ثانوي أو التبديل بينهما لاحقاً في أي وقت.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Primary / Default Option: Roll Sticker (Zebra) */}
        <div
          onClick={() => setSelectedBrand('zebra')}
          className={`flex cursor-pointer flex-col justify-between rounded-xl border bg-white p-6 transition-colors ${
            selectedBrand === 'zebra'
              ? 'border-blue-700 ring-2 ring-blue-700/15'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-blue-700">
                  الخيار الافتراضي
                </div>
                <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Printer className="h-5 w-5 text-blue-700" />
                  <span>رول ستيكر الطباعة (Zebra / حراري)</span>
                </h2>
              </div>
              {selectedBrand === 'zebra' && (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-700" />
              )}
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              طباعة مباشرة على بكر استيكر الباركود الحراري بمقاسات المحلات والمخازن والشحن مع دعم التغميق والدقة وتصدير كود ZPL II.
            </p>

            <div className="space-y-3 border-t border-slate-100 pt-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  مقاس رول الاستيكر
                </label>
                <select
                  value={selectedZebraPreset}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    setSelectedBrand('zebra');
                    setSelectedZebraPreset(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {ZEBRA_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  دقة الطابعة الحرارية
                </label>
                <select
                  value={selectedZebraDpi}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    setSelectedBrand('zebra');
                    setSelectedZebraDpi(parseInt(e.target.value, 10) as ZebraDpi);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value={203}>203 DPI (ZD220 / GK420 القياسي)</option>
                  <option value={300}>300 DPI (ZD420 / ZT230)</option>
                  <option value={600}>600 DPI (دقة فائقة)</option>
                </select>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleStartWithRoll();
            }}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
          >
            <span>البدء بطباعة رول الاستيكر (الافتراضي)</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Secondary Option: A4 Sticker Sheet (HP) */}
        <div
          onClick={() => setSelectedBrand('hp')}
          className={`flex cursor-pointer flex-col justify-between rounded-xl border bg-white p-6 transition-colors ${
            selectedBrand === 'hp'
              ? 'border-blue-700 ring-2 ring-blue-700/15'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  خيار ثانوي
                </div>
                <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-slate-900">
                  <Layers className="h-5 w-5 text-slate-700" />
                  <span>ورق ملصقات A4 (طابعات HP)</span>
                </h2>
              </div>
              {selectedBrand === 'hp' && (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-700" />
              )}
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              طباعة مجمعة على أفرخ ورق استيكر A4 (210×297 مم) لطابعات الليزر وإنك جت HP مع تحديد تقسيم الورقة وبدء الطباعة من أي خانة متبقية.
            </p>

            <div className="space-y-3 border-t border-slate-100 pt-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  تقسيم ورقة استيكر A4
                </label>
                <select
                  value={selectedHpPreset}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    setSelectedBrand('hp');
                    setSelectedHpPreset(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {HP_A4_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleStartWithA4();
            }}
            className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
              selectedBrand === 'hp'
                ? 'bg-blue-700 text-white hover:bg-blue-800'
                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <span>اختيار ورق A4 والبدء</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
