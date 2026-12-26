import React from 'react';
import { Monitor, Printer, Terminal, CheckCircle2 } from 'lucide-react';
import type { PrintConfig } from '../types/barcode';
import { getActiveHpGrid, getActiveZebraSize } from '../data/presets';

interface WindowsGuidePanelProps {
  config: PrintConfig;
  onTriggerPrint: () => void;
}

export const WindowsGuidePanel: React.FC<WindowsGuidePanelProps> = ({
  config,
  onTriggerPrint,
}) => {
  const hpGrid = getActiveHpGrid(config);
  const zebraSize = getActiveZebraSize(config);

  return (
    <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            دليل الطباعة الاحترافية على نظام ويندوز (Windows 10 / 11)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            خطوات سريعة لضمان مطابقة أبعاد الملصقات بنسبة 100% دون إزاحة أو تصغير على طابعات HP و Zebra.
          </p>
        </div>
        <button
          type="button"
          onClick={onTriggerPrint}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Printer className="h-4 w-4" />
          <span>فتح نافذة طباعة ويندوز</span>
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* HP A4 Windows Guide */}
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Printer className="h-4 w-4 text-blue-700" />
            <span>1. إعدادات طابعات HP (LaserJet / Inkjet) على ورق A4</span>
          </div>
          <p className="text-xs text-slate-600">
            الإعداد النشط حالياً: <strong>{hpGrid.name}</strong>
          </p>
          <ul className="space-y-2.5 text-xs leading-relaxed text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                من نافذة الطباعة في Chrome أو Edge اختر حجم الورق <strong>A4 (210 × 297 mm)</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                اضبط خيار الحجم (Scale) على <strong>Actual size / الحجم الفعلي (100%)</strong> — لا تختر Fit to page.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                اضبط الهوامش (Margins) على <strong>None / بلا هوامش</strong>، وألغِ تفعيل Headers and footers.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                إذا لاحظت انحرافاً بسيطاً في درج سحب الورق بطابعة HP، استخدم خانة{' '}
                <strong>إزاحة X / Y (مم)</strong> لتعديل موضع الطباعة بدقة نصف مليمتر.
              </span>
            </li>
          </ul>
        </div>

        {/* Zebra Windows Guide */}
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Monitor className="h-4 w-4 text-blue-700" />
            <span>2. إعدادات طابعات Zebra الحرارية (ZDesigner / ZPL)</span>
          </div>
          <p className="text-xs text-slate-600">
            المقاس الحراري النشط: <strong>{zebraSize.widthMm} × {zebraSize.heightMm} مم</strong> ({config.zebraDpi} DPI)
          </p>
          <ul className="space-y-2.5 text-xs leading-relaxed text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                <strong>الطباعة عبر تعريف ويندوز:</strong> من لوحة تحكم ويندوز (Printers & Scanners) افتح Printing Preferences لطابعة Zebra وحدد المقاس{' '}
                <span className="font-mono-code font-semibold">{zebraSize.widthMm} × {zebraSize.heightMm} mm</span>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                اضبط نوع Dithering في تعريف ZDesigner على <strong>None</strong> للحصول على أعمدة باركود سوداء حادة دون تشويش.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                <strong>الطباعة المباشرة فائقة السرعة (ZPL II):</strong> حمّل ملف <span className="font-mono-code">.zpl</span> وأرسله مباشرة عبر Zebra Setup Utilities أو موجه أوامر ويندوز:
              </span>
            </li>
          </ul>
          <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-900 px-3 py-2 text-xs text-slate-100">
            <Terminal className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <code dir="ltr" className="font-mono-code truncate text-[11px]">
              COPY /B zebra-code128.zpl \\localhost\ZDesigner_ZD220
            </code>
          </div>
        </div>
      </div>

      {/* Desktop App Tip */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-700">
        <strong>تشغيل كتطبيق ويندوز مستقل (بدون شريط المتصفح):</strong> من متصفح Edge أو Chrome على ويندوز، اضغط قائمة النقاط الثلاث ثم{' '}
        <strong>Apps → Install this site as an app</strong> (أو تثبيت التطبيق)، ليظهر بأيقونة مستقلة على سطح المكتب وقائمة ابدأ.
      </div>
    </div>
  );
};
