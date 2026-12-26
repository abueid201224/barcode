import React, { useMemo } from 'react';
import type { BarcodeLabelItem, PrintConfig } from '../types/barcode';
import { encodeCode128 } from '../utils/code128';
import { resolveItemConfig } from '../utils/excelHandler';

export interface StickerMetrics {
  valid: boolean;
  error?: string;
  totalModules: number;
  moduleWidthMm: number;
  moduleWidthMil: number;
  scanQuality: 'excellent' | 'good' | 'tight' | 'invalid';
  scanLabel: string;
  usedSubsets: string;
  checksum: number;
}

export function computeStickerMetrics(
  code: string,
  widthMm: number,
  heightMm: number,
  config: PrintConfig
): StickerMetrics {
  const encoded = encodeCode128(code, config.subset);
  if (!encoded.valid) {
    return {
      valid: false,
      error: encoded.error,
      totalModules: 0,
      moduleWidthMm: 0,
      moduleWidthMil: 0,
      scanQuality: 'invalid',
      scanLabel: encoded.error || 'قيمة غير صالحة',
      usedSubsets: '',
      checksum: 0,
    };
  }

  const paddingMm = config.autoFormat
    ? Math.max(1.2, Math.min(3.5, Math.min(widthMm, heightMm) * 0.06))
    : config.paddingMm;

  const usableWidthMm = Math.max(10, widthMm - paddingMm * 2);
  // Require 10-module quiet zones on each side (20 modules total)
  const effectiveModules = encoded.totalModules + 20;
  const moduleWidthMm = usableWidthMm / effectiveModules;
  const moduleWidthMil = moduleWidthMm * 39.3701;

  let scanQuality: StickerMetrics['scanQuality'] = 'excellent';
  let scanLabel = 'ممتاز للمسح الضوئي';

  if (moduleWidthMm < 0.19) {
    scanQuality = 'tight';
    scanLabel = 'مضغوط جداً — قلل الحروف أو كبّر الملصق';
  } else if (moduleWidthMm < 0.25) {
    scanQuality = 'good';
    scanLabel = 'جيد (مناسب للطباعة عالية الدقة)';
  }

  return {
    valid: true,
    totalModules: encoded.totalModules,
    moduleWidthMm,
    moduleWidthMil,
    scanQuality,
    scanLabel,
    usedSubsets: encoded.usedSubsets,
    checksum: encoded.checksum,
  };
}

interface BarcodeStickerProps {
  item: BarcodeLabelItem;
  widthMm: number;
  heightMm: number;
  config: PrintConfig;
  scale?: number; // px per mm for screen preview; omit when printing in pure mm
  showCutBorder?: boolean;
  showGuides?: boolean;
  rotation?: 0 | 90 | 180 | 270;
}

export const BarcodeSticker: React.FC<BarcodeStickerProps> = ({
  item,
  widthMm,
  heightMm,
  config,
  scale,
  showCutBorder = false,
  showGuides = false,
  rotation,
}) => {
  const effectiveConfig = useMemo(() => resolveItemConfig(config, item), [config, item]);
  const effectiveRotation = rotation ?? item.overrides?.rotation ?? (effectiveConfig.printerBrand === 'zebra' ? effectiveConfig.zebraRotation : 0);

  const encoded = useMemo(
    () => encodeCode128(item.code, effectiveConfig.subset),
    [item.code, effectiveConfig.subset]
  );

  const isRotatedQuarter = effectiveRotation === 90 || effectiveRotation === 270;
  const effectiveW = isRotatedQuarter ? heightMm : widthMm;
  const effectiveH = isRotatedQuarter ? widthMm : heightMm;

  const padMm = effectiveConfig.autoFormat
    ? Math.max(1.1, Math.min(3.4, Math.min(effectiveW, effectiveH) * 0.065))
    : effectiveConfig.paddingMm;

  const hasTitle = effectiveConfig.showTitle && item.title.trim().length > 0;
  const hasSubtitle = effectiveConfig.showSubtitle && item.subtitle.trim().length > 0;
  const hasHuman = effectiveConfig.showHumanText && encoded.valid;

  // Auto-calculated typographic scale in mm based on sticker height
  const baseTitleMm = effectiveConfig.autoFormat
    ? Math.max(2.3, Math.min(4.8, effectiveH * 0.115)) * effectiveConfig.fontSizeScale
    : 3.0 * effectiveConfig.fontSizeScale;

  const baseSubMm = effectiveConfig.autoFormat
    ? Math.max(2.1, Math.min(4.4, effectiveH * 0.105)) * effectiveConfig.fontSizeScale
    : 2.8 * effectiveConfig.fontSizeScale;

  const baseHumanMm = effectiveConfig.autoFormat
    ? Math.max(2.1, Math.min(3.8, effectiveH * 0.095)) * effectiveConfig.fontSizeScale
    : 2.7 * effectiveConfig.fontSizeScale;

  const unit = (mm: number) => (scale !== undefined ? `${mm * scale}px` : `${mm}mm`);

  const quietModules = 10;
  const vbWidth = encoded.valid ? encoded.totalModules + quietModules * 2 : 100;

  const innerAlign =
    effectiveConfig.align === 'right'
      ? 'items-start text-right'
      : effectiveConfig.align === 'left'
        ? 'items-end text-left'
        : 'items-center text-center';

  const containerStyle: React.CSSProperties = {
    width: unit(widthMm),
    height: unit(heightMm),
    padding: unit(padMm),
    boxSizing: 'border-box',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#ffffff',
    border: showCutBorder ? '0.25mm dashed #94a3b8' : undefined,
  };

  const innerContentStyle: React.CSSProperties =
    effectiveRotation === 0
      ? { width: '100%', height: '100%' }
      : {
          width: isRotatedQuarter ? unit(heightMm - padMm * 2) : '100%',
          height: isRotatedQuarter ? unit(widthMm - padMm * 2) : '100%',
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: `translate(-50%, -50%) rotate(${effectiveRotation}deg)`,
        };

  return (
    <div style={containerStyle} className="select-none bg-white text-black">
      {showGuides && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: unit(padMm),
            border: '1px dashed rgba(37, 99, 235, 0.35)',
            pointerEvents: 'none',
          }}
        />
      )}

      <div
        style={innerContentStyle}
        className={`flex flex-col justify-between ${innerAlign}`}
      >
        {hasTitle && (
          <div
            style={{
              fontSize: unit(baseTitleMm),
              lineHeight: 1.15,
              maxWidth: '100%',
            }}
            className="w-full truncate font-semibold text-black"
          >
            {item.title}
          </div>
        )}

        <div
          className="flex w-full flex-1 flex-col items-center justify-center overflow-hidden"
          style={{
            minHeight: 0,
            marginTop: hasTitle ? unit(0.6) : 0,
            marginBottom: hasSubtitle ? unit(0.6) : 0,
          }}
        >
          {encoded.valid ? (
            <svg
              viewBox={`0 0 ${vbWidth} 100`}
              preserveAspectRatio="none"
              shapeRendering="crispEdges"
              style={{
                width: '100%',
                height: effectiveConfig.autoFormat ? '100%' : `${effectiveConfig.barcodeHeightPercent}%`,
                minHeight: unit(Math.max(4, effectiveH * 0.25)),
                maxHeight: '100%',
                display: 'block',
              }}
              aria-label={`Code 128 barcode for ${encoded.normalizedText}`}
            >
              <rect x={0} y={0} width={vbWidth} height={100} fill="#ffffff" />
              {encoded.bars.map((bar, idx) => (
                <rect
                  key={idx}
                  x={quietModules + bar.x}
                  y={0}
                  width={bar.width}
                  height={100}
                  fill="#000000"
                />
              ))}
            </svg>
          ) : (
            <div
              style={{ fontSize: unit(Math.max(2, baseHumanMm * 0.9)) }}
              className="flex h-full w-full items-center justify-center border border-red-300 bg-red-50 px-1 text-center text-red-700"
            >
              {encoded.error}
            </div>
          )}

          {hasHuman && (
            <div
              dir="ltr"
              style={{
                fontSize: unit(baseHumanMm),
                lineHeight: 1.1,
                marginTop: unit(0.5),
                letterSpacing: '0.06em',
              }}
              className="font-mono-code w-full truncate text-center font-semibold text-black"
            >
              {encoded.normalizedText}
            </div>
          )}
        </div>

        {hasSubtitle && (
          <div
            style={{
              fontSize: unit(baseSubMm),
              lineHeight: 1.15,
              maxWidth: '100%',
            }}
            className="w-full truncate font-bold text-black tabular-nums"
          >
            {item.subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
