import React, { useMemo } from 'react';
import { ZoomIn, ZoomOut, Maximize2, CheckCircle2, AlertTriangle, Eye, Layers } from 'lucide-react';
import type { BarcodeLabelItem, PrintConfig } from '../types/barcode';
import { getActiveHpGrid, getActiveZebraSize } from '../data/presets';
import { BarcodeSticker, computeStickerMetrics } from './BarcodeSticker';
import { mmToDots } from '../utils/zplGenerator';

interface LivePreviewCanvasProps {
  activeItem: BarcodeLabelItem;
  batchItems: BarcodeLabelItem[];
  useBatchInPreview: boolean;
  config: PrintConfig;
  previewMode: 'sheet' | 'single';
  onPreviewModeChange: (mode: 'sheet' | 'single') => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onSelectHpStartCell: (cellIndex: number) => void;
}

export const LivePreviewCanvas: React.FC<LivePreviewCanvasProps> = ({
  activeItem,
  batchItems,
  useBatchInPreview,
  config,
  previewMode,
  onPreviewModeChange,
  zoom,
  onZoomChange,
  onSelectHpStartCell,
}) => {
  const hpGrid = useMemo(() => getActiveHpGrid(config), [config]);
  const zebraSize = useMemo(() => getActiveZebraSize(config), [config]);

  const targetWidthMm = config.printerBrand === 'hp' ? hpGrid.labelWidthMm : zebraSize.widthMm;
  const targetHeightMm = config.printerBrand === 'hp' ? hpGrid.labelHeightMm : zebraSize.heightMm;

  const metrics = useMemo(
    () => computeStickerMetrics(activeItem.code, targetWidthMm, targetHeightMm, config),
    [activeItem.code, targetWidthMm, targetHeightMm, config]
  );

  // Expand items list for previewing A4 sheet or Zebra roll
  const expandedLabels = useMemo(() => {
    const source = useBatchInPreview && batchItems.length > 0 ? batchItems : [activeItem];
    const list: BarcodeLabelItem[] = [];

    if (config.printerBrand === 'hp' && !useBatchInPreview && config.hpFillFullSheet) {
      const totalCells = hpGrid.cols * hpGrid.rows;
      const count = Math.max(1, totalCells - (config.hpStartCell - 1));
      for (let i = 0; i < count; i++) {
        list.push(activeItem);
      }
      return list;
    }

    for (const item of source) {
      const copies = Math.max(1, Math.min(200, item.copies || 1));
      for (let c = 0; c < copies; c++) {
        list.push(item);
      }
    }
    return list;
  }, [activeItem, batchItems, useBatchInPreview, config.printerBrand, config.hpFillFullSheet, config.hpStartCell, hpGrid.cols, hpGrid.rows]);

  // Base px-per-mm ratio
  const a4Scale = 2.45 * zoom;
  const singleScale = Math.min(7.5, Math.max(3.2, 260 / Math.max(targetWidthMm, targetHeightMm))) * zoom;
  const zebraStripScale = Math.min(5.2, Math.max(2.4, 210 / zebraSize.widthMm)) * zoom;

  const totalCellsPerSheet = hpGrid.cols * hpGrid.rows;
  const startCellZero = Math.max(0, Math.min(totalCellsPerSheet - 1, config.hpStartCell - 1));

  return (
    <div className="flex h-full min-h-[540px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => onPreviewModeChange('sheet')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              previewMode === 'sheet'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{config.printerBrand === 'hp' ? 'معاينة ورقة A4 كاملة' : 'معاينة رول زيبرا'}</span>
          </button>
          <button
            type="button"
            onClick={() => onPreviewModeChange('single')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              previewMode === 'single'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>فحص ملصق مفرد</span>
          </button>
        </div>

        {/* Technical Scanability & Dimensions Metadata (unboxed text per zero-pill discipline) */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-mono-code font-medium text-slate-800">
            {targetWidthMm} × {targetHeightMm} mm
          </span>
          <span aria-hidden="true" className="text-slate-300">|</span>
          {config.printerBrand === 'zebra' ? (
            <span className="font-mono-code text-slate-600">
              {mmToDots(targetWidthMm, config.zebraDpi)}×{mmToDots(targetHeightMm, config.zebraDpi)} dots @ {config.zebraDpi} DPI
            </span>
          ) : (
            <span className="text-slate-600">
              {hpGrid.cols * hpGrid.rows} ملصق/ورقة ({hpGrid.cols}×{hpGrid.rows})
            </span>
          )}
          <span aria-hidden="true" className="text-slate-300">|</span>
          {metrics.valid ? (
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                metrics.scanQuality === 'tight' ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {metrics.scanQuality === 'tight' ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{metrics.scanLabel}</span>
              <span className="font-mono-code text-[11px] text-slate-500">
                (X={metrics.moduleWidthMm.toFixed(2)}mm)
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-medium text-red-600">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{metrics.scanLabel}</span>
            </span>
          )}
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(0.5, +(zoom - 0.15).toFixed(2)))}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            title="تصغير"
            aria-label="تصغير المعاينة"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono-code w-12 text-center text-xs font-medium text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(2, +(zoom + 0.15).toFixed(2)))}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            title="تكبير"
            aria-label="تكبير المعاينة"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(1)}
            className="flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            title="إعادة الضبط 100%"
          >
            <Maximize2 className="h-3 w-3" />
            <span>ملائمة</span>
          </button>
        </div>
      </div>

      {/* Drafting Canvas Viewport */}
      <div className="canvas-drafting-grid relative flex flex-1 items-start justify-center overflow-auto p-6 lg:p-8">
        {previewMode === 'single' ? (
          <div className="my-auto flex flex-col items-center gap-4">
            {/* Top Dimension Marker */}
            <div className="flex w-full items-center justify-between px-1 text-xs text-slate-500">
              <span>العرض: <strong className="font-mono-code text-slate-800">{targetWidthMm} مم</strong></span>
              <span>الارتفاع: <strong className="font-mono-code text-slate-800">{targetHeightMm} مم</strong></span>
            </div>

            <div className="rounded-md border border-slate-300 bg-white p-0 shadow-md ring-1 ring-slate-900/5">
              <BarcodeSticker
                item={activeItem}
                widthMm={targetWidthMm}
                heightMm={targetHeightMm}
                config={config}
                scale={singleScale}
                showGuides={true}
              />
            </div>

            {/* Technical Breakdown under Single Sticker */}
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-600">
              <span>الترميز: <strong className="font-mono-code text-slate-900">{metrics.usedSubsets || '—'}</strong></span>
              <span aria-hidden="true">·</span>
              <span>إجمالي الوحدات: <strong className="font-mono-code text-slate-900">{metrics.totalModules}</strong></span>
              <span aria-hidden="true">·</span>
              <span>رقم التحقق (Checksum): <strong className="font-mono-code text-slate-900">{metrics.checksum}</strong></span>
              <span aria-hidden="true">·</span>
              <span>الهامش الآمن: <strong className="font-mono-code text-slate-900">10×</strong></span>
            </div>
          </div>
        ) : config.printerBrand === 'hp' ? (
          <div className="flex flex-col items-center gap-3">
            <div className="text-xs text-slate-600">
              اضغط على أي خانة في الورقة لتحديد موضع بداية الطباعة (تخطي الملصقات المستخدمة مسبقاً — البداية الحالية: خانة{' '}
              <strong className="font-mono-code text-blue-700">{config.hpStartCell}</strong>)
            </div>

            {/* Full A4 Sheet (210 × 297 mm) */}
            <div
              style={{
                width: `${210 * a4Scale}px`,
                height: `${297 * a4Scale}px`,
                position: 'relative',
                backgroundColor: '#ffffff',
                boxShadow: '0 8px 30px rgba(15, 23, 42, 0.12)',
                border: '1px solid #cbd5e1',
                overflow: 'hidden',
              }}
              dir="ltr"
            >
              {/* Calibration Offset Guide */}
              {(config.hpOffsetXMm !== 0 || config.hpOffsetYMm !== 0) && (
                <div
                  className="pointer-events-none absolute top-1.5 left-2 z-10 text-[10px] font-mono-code text-blue-600"
                >
                  Offset: X {config.hpOffsetXMm > 0 ? `+${config.hpOffsetXMm}` : config.hpOffsetXMm}mm, Y{' '}
                  {config.hpOffsetYMm > 0 ? `+${config.hpOffsetYMm}` : config.hpOffsetYMm}mm
                </div>
              )}

              {Array.from({ length: totalCellsPerSheet }).map((_, cellIdx) => {
                const row = Math.floor(cellIdx / hpGrid.cols);
                const col = cellIdx % hpGrid.cols;
                const leftMm =
                  hpGrid.marginLeftMm +
                  col * (hpGrid.labelWidthMm + hpGrid.gapXMm) +
                  config.hpOffsetXMm;
                const topMm =
                  hpGrid.marginTopMm +
                  row * (hpGrid.labelHeightMm + hpGrid.gapYMm) +
                  config.hpOffsetYMm;

                const isSkipped = cellIdx < startCellZero;
                const labelIndex = cellIdx - startCellZero;
                const itemForCell = !isSkipped ? expandedLabels[labelIndex] : undefined;

                return (
                  <button
                    key={cellIdx}
                    type="button"
                    onClick={() => onSelectHpStartCell(cellIdx + 1)}
                    title={`تحديد البداية من الخانة ${cellIdx + 1}`}
                    style={{
                      position: 'absolute',
                      left: `${leftMm * a4Scale}px`,
                      top: `${topMm * a4Scale}px`,
                      width: `${hpGrid.labelWidthMm * a4Scale}px`,
                      height: `${hpGrid.labelHeightMm * a4Scale}px`,
                    }}
                    className={`group text-left transition-colors focus:outline-none ${
                      isSkipped
                        ? 'border border-dashed border-slate-200 bg-slate-100/70'
                        : itemForCell
                          ? 'ring-1 ring-slate-200 hover:ring-2 hover:ring-blue-500'
                          : 'border border-dashed border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/30'
                    }`}
                  >
                    {itemForCell ? (
                      <BarcodeSticker
                        item={itemForCell}
                        widthMm={hpGrid.labelWidthMm}
                        heightMm={hpGrid.labelHeightMm}
                        config={config}
                        scale={a4Scale}
                        showCutBorder={config.hpShowCutLines}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] font-mono-code text-slate-400 group-hover:text-blue-600">
                        {isSkipped ? `مستخدم (${cellIdx + 1})` : cellIdx + 1}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {expandedLabels.length + startCellZero > totalCellsPerSheet && (
              <div className="text-xs font-medium text-slate-700">
                سيتم توزيع{' '}
                <strong className="font-mono-code text-blue-700">{expandedLabels.length}</strong>{' '}
                ملصق على{' '}
                <strong className="font-mono-code text-blue-700">
                  {Math.ceil((expandedLabels.length + startCellZero) / totalCellsPerSheet)}
                </strong>{' '}
                صفحات A4 عند الطباعة.
              </div>
            )}
          </div>
        ) : (
          /* Zebra Thermal Roll Strip Preview */
          <div className="flex flex-col items-center gap-4">
            <div className="text-xs text-slate-600">
              معاينة شريط الرول الحراري ({zebraSize.widthMm} × {zebraSize.heightMm} مم · فجوة{' '}
              {zebraSize.gapMm} مم · إجمالي{' '}
              <strong className="font-mono-code text-slate-900">{expandedLabels.length}</strong> ملصق)
            </div>

            <div className="flex flex-col items-center rounded-lg border border-slate-300 bg-slate-200/80 px-5 py-6 shadow-inner">
              {expandedLabels.slice(0, 8).map((lbl, idx) => (
                <React.Fragment key={`${lbl.id}-${idx}`}>
                  <div className="overflow-hidden rounded-[4px] border border-slate-300 bg-white shadow-xs">
                    <BarcodeSticker
                      item={lbl}
                      widthMm={zebraSize.widthMm}
                      heightMm={zebraSize.heightMm}
                      config={config}
                      scale={zebraStripScale}
                    />
                  </div>
                  {idx < Math.min(expandedLabels.length, 8) - 1 && (
                    <div
                      style={{ height: `${Math.max(2, zebraSize.gapMm) * zebraStripScale}px` }}
                      className="flex w-full items-center justify-center"
                    >
                      <div className="h-px w-full border-t border-dashed border-slate-400/70" />
                    </div>
                  )}
                </React.Fragment>
              ))}
              {expandedLabels.length > 8 && (
                <div className="mt-3 text-xs font-medium text-slate-600">
                  + {expandedLabels.length - 8} ملصق إضافي في قائمة الطباعة
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
