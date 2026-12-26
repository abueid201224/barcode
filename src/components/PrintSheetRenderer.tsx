import React, { useMemo } from 'react';
import type { BarcodeLabelItem, PrintConfig } from '../types/barcode';
import { getActiveHpGrid, getActiveZebraSize } from '../data/presets';
import { BarcodeSticker } from './BarcodeSticker';

interface PrintSheetRendererProps {
  items: BarcodeLabelItem[];
  config: PrintConfig;
}

export const PrintSheetRenderer: React.FC<PrintSheetRendererProps> = ({ items, config }) => {
  const hpGrid = useMemo(() => getActiveHpGrid(config), [config]);
  const zebraSize = useMemo(() => getActiveZebraSize(config), [config]);

  const expandedLabels = useMemo(() => {
    if (config.printerBrand === 'hp' && items.length === 1 && config.hpFillFullSheet) {
      const totalPerSheet = hpGrid.cols * hpGrid.rows;
      const startOffset = Math.max(0, Math.min(totalPerSheet - 1, config.hpStartCell - 1));
      const fillCount = Math.max(1, totalPerSheet - startOffset);
      return Array.from({ length: fillCount }, () => items[0]);
    }

    const list: BarcodeLabelItem[] = [];
    for (const item of items) {
      const copies = Math.max(1, item.copies || 1);
      for (let i = 0; i < copies; i++) {
        list.push(item);
      }
    }
    return list;
  }, [items, config.printerBrand, config.hpFillFullSheet, config.hpStartCell, hpGrid.cols, hpGrid.rows]);

  // Dynamic @page rules matching selected printer hardware
  const pageStyleCss =
    config.printerBrand === 'hp'
      ? `@page { size: A4 portrait; margin: 0mm; }`
      : `@page { size: ${zebraSize.widthMm}mm ${zebraSize.heightMm}mm; margin: 0mm; }`;

  if (config.printerBrand === 'zebra') {
    return (
      <div className="print-only-root" dir="ltr">
        <style>{pageStyleCss}</style>
        {expandedLabels.map((lbl, idx) => (
          <div
            key={`z-${lbl.id}-${idx}`}
            className="print-page-break"
            style={{
              width: `${zebraSize.widthMm}mm`,
              height: `${zebraSize.heightMm}mm`,
              overflow: 'hidden',
              margin: 0,
              padding: 0,
            }}
          >
            <BarcodeSticker
              item={lbl}
              widthMm={zebraSize.widthMm}
              heightMm={zebraSize.heightMm}
              config={config}
            />
          </div>
        ))}
      </div>
    );
  }

  // HP A4 Sheet Pagination
  const cellsPerSheet = Math.max(1, hpGrid.cols * hpGrid.rows);
  const startCellZero = Math.max(0, Math.min(cellsPerSheet - 1, config.hpStartCell - 1));

  // Total slots occupied across pages (including skipped cells on page 1)
  const totalSlotsNeeded = startCellZero + expandedLabels.length;
  const pageCount = Math.max(1, Math.ceil(totalSlotsNeeded / cellsPerSheet));

  return (
    <div className="print-only-root" dir="ltr">
      <style>{pageStyleCss}</style>
      {Array.from({ length: pageCount }).map((_, pageIdx) => {
        return (
          <div
            key={`a4-page-${pageIdx}`}
            className="print-page-break"
            style={{
              position: 'relative',
              width: '210mm',
              height: '297mm',
              margin: 0,
              padding: 0,
              overflow: 'hidden',
              backgroundColor: '#ffffff',
            }}
          >
            {Array.from({ length: cellsPerSheet }).map((__, cellIdx) => {
              const globalSlot = pageIdx * cellsPerSheet + cellIdx;
              const labelIndex = globalSlot - startCellZero;
              if (labelIndex < 0 || labelIndex >= expandedLabels.length) {
                return null;
              }
              const item = expandedLabels[labelIndex];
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

              return (
                <div
                  key={`cell-${pageIdx}-${cellIdx}`}
                  style={{
                    position: 'absolute',
                    left: `${leftMm}mm`,
                    top: `${topMm}mm`,
                    width: `${hpGrid.labelWidthMm}mm`,
                    height: `${hpGrid.labelHeightMm}mm`,
                  }}
                >
                  <BarcodeSticker
                    item={item}
                    widthMm={hpGrid.labelWidthMm}
                    heightMm={hpGrid.labelHeightMm}
                    config={config}
                    showCutBorder={config.hpShowCutLines}
                  />
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
