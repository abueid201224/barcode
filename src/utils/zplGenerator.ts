import type { BarcodeLabelItem, PrintConfig } from '../types/barcode';
import { getActiveZebraSize } from '../data/presets';
import { encodeCode128 } from './code128';
import { resolveItemConfig } from './excelHandler';

/**
 * Converts millimeters to Zebra printer dots based on DPI (203 / 300 / 600).
 * 203 DPI ≈ 8 dots/mm | 300 DPI ≈ 11.811 dots/mm | 600 DPI ≈ 23.622 dots/mm
 */
export function mmToDots(mm: number, dpi: 203 | 300 | 600): number {
  const dotsPerMm = dpi / 25.4;
  return Math.max(1, Math.round(mm * dotsPerMm));
}

function sanitizeZplField(text: string): string {
  // Replace control characters and ZPL caret/tilde prefixes safely
  return text.replace(/[\^~]/g, ' ').replace(/[\r\n]+/g, ' ').trim();
}

export function generateZplBatch(items: BarcodeLabelItem[], config: PrintConfig): string {
  const blocks: string[] = [];

  for (const item of items) {
    const itemConfig = resolveItemConfig(config, item);
    const labelSize = getActiveZebraSize(itemConfig);
    const dpi = itemConfig.zebraDpi;
    const pw = mmToDots(labelSize.widthMm, dpi);
    const ll = mmToDots(labelSize.heightMm, dpi);
    const padDots = mmToDots(
      itemConfig.autoFormat ? Math.min(2.5, labelSize.heightMm * 0.08) : itemConfig.paddingMm,
      dpi
    );

    const mediaCmd =
      itemConfig.zebraMediaType === 'gap'
        ? '^MNY'
        : itemConfig.zebraMediaType === 'black_mark'
          ? '^MNM'
          : '^MNN';

    const rotChar =
      itemConfig.zebraRotation === 90
        ? 'R'
        : itemConfig.zebraRotation === 180
          ? 'I'
          : itemConfig.zebraRotation === 270
            ? 'B'
            : 'N';

    const encoded = encodeCode128(item.code, itemConfig.subset);
    const totalModules = encoded.valid ? encoded.totalModules : 90;
    const usableWidth = Math.max(80, pw - padDots * 2);

    const maxModuleWidth = Math.floor(usableWidth / (totalModules + 20));
    const moduleDots = Math.max(1, Math.min(6, maxModuleWidth));
    const actualBarcodeWidth = totalModules * moduleDots;
    const startX = Math.max(padDots, Math.round((pw - actualBarcodeWidth) / 2));

    const hasTitle = itemConfig.showTitle && item.title.trim().length > 0;
    const hasSubtitle = itemConfig.showSubtitle && item.subtitle.trim().length > 0;

    const titleHeight = hasTitle ? mmToDots(Math.max(3.2, labelSize.heightMm * 0.16), dpi) : 0;
    const subtitleHeight = hasSubtitle ? mmToDots(Math.max(3.2, labelSize.heightMm * 0.15), dpi) : 0;
    const textHeight = itemConfig.showHumanText ? mmToDots(3.2, dpi) : 0;

    const availableBarHeight = Math.max(
      mmToDots(6, dpi),
      ll - padDots * 2 - titleHeight - subtitleHeight - textHeight - mmToDots(1.5, dpi)
    );
    const barHeightDots = itemConfig.autoFormat
      ? availableBarHeight
      : Math.max(mmToDots(5, dpi), Math.round((ll * itemConfig.barcodeHeightPercent) / 100));

    let currentY = padDots;
    const lines: string[] = [
      '^XA',
      '^CI28',
      `^PW${pw}`,
      `^LL${ll}`,
      `^MD${itemConfig.zebraDarkness}`,
      `^PR${itemConfig.zebraSpeed}`,
      mediaCmd,
      '^LH0,0',
    ];

    if (hasTitle) {
      const fontH = Math.max(18, Math.round(titleHeight * 0.78));
      const fontW = Math.round(fontH * 0.9);
      lines.push(
        `^FO${padDots},${currentY}^A0${rotChar},${fontH},${fontW}^FB${usableWidth},1,0,C,0^FD${sanitizeZplField(item.title)}^FS`
      );
      currentY += titleHeight + Math.round(padDots * 0.3);
    }

    const humanFlag = itemConfig.showHumanText ? 'Y' : 'N';
    const subsetPrefix =
      itemConfig.subset === 'C' ? '>:' : itemConfig.subset === 'A' ? '>9' : '';

    lines.push(`^FO${startX},${currentY}^BY${moduleDots},3,${barHeightDots}`);
    lines.push(`^BC${rotChar},${barHeightDots},${humanFlag},N,N`);
    lines.push(`^FD${subsetPrefix}${sanitizeZplField(item.code)}^FS`);

    if (hasSubtitle) {
      const subY = Math.min(
        ll - padDots - subtitleHeight,
        currentY + barHeightDots + textHeight + Math.round(padDots * 0.4)
      );
      const fontH = Math.max(16, Math.round(subtitleHeight * 0.78));
      const fontW = Math.round(fontH * 0.9);
      lines.push(
        `^FO${padDots},${subY}^A0${rotChar},${fontH},${fontW}^FB${usableWidth},1,0,C,0^FD${sanitizeZplField(item.subtitle)}^FS`
      );
    }

    lines.push(`^PQ${Math.max(1, item.copies)},0,1,Y`);
    lines.push('^XZ');
    blocks.push(lines.join('\n'));
  }

  return blocks.join('\n\n');
}
