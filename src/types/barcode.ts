export type PrinterBrand = 'hp' | 'zebra';

export type Code128Subset = 'auto' | 'B' | 'C' | 'A';

export type ZebraDpi = 203 | 300 | 600;
export type ZebraMediaType = 'gap' | 'black_mark' | 'continuous';
export type LabelRotation = 0 | 90 | 180 | 270;

export interface A4SheetPreset {
  id: string;
  name: string;
  description: string;
  cols: number;
  rows: number;
  labelWidthMm: number;
  labelHeightMm: number;
  marginTopMm: number;
  marginLeftMm: number;
  gapXMm: number;
  gapYMm: number;
  isCustom?: boolean;
}

export interface ZebraLabelPreset {
  id: string;
  name: string;
  description: string;
  widthMm: number;
  heightMm: number;
  gapMm: number;
  isCustom?: boolean;
}

export interface LabelItemOverrides {
  printerBrand?: PrinterBrand;
  presetId?: string;
  subset?: Code128Subset;
  showTitle?: boolean;
  showSubtitle?: boolean;
  showHumanText?: boolean;
  rotation?: LabelRotation;
  fontSizeScale?: number;
  align?: 'center' | 'right' | 'left';
}

export interface BarcodeLabelItem {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  copies: number;
  overrides?: LabelItemOverrides;
  sourceRow?: number;
}

export interface SequentialExecutionStage {
  stageIndex: number;
  printerBrand: PrinterBrand;
  presetId: string;
  presetLabel: string;
  items: BarcodeLabelItem[];
  totalCopies: number;
  rowRangeLabel: string;
}

export interface PrintConfig {
  printerBrand: PrinterBrand;
  subset: Code128Subset;
  showHumanText: boolean;
  showTitle: boolean;
  showSubtitle: boolean;
  autoFormat: boolean;
  barcodeHeightPercent: number; // 35 - 75%
  paddingMm: number; // 1 - 6mm
  fontSizeScale: number; // 0.8 - 1.3
  align: 'center' | 'right' | 'left';

  // HP A4 Settings
  hpPresetId: string;
  hpCustomGrid: {
    cols: number;
    rows: number;
    labelWidthMm: number;
    labelHeightMm: number;
    marginTopMm: number;
    marginLeftMm: number;
    gapXMm: number;
    gapYMm: number;
  };
  hpDpiMode: '600' | '1200';
  hpOffsetXMm: number;
  hpOffsetYMm: number;
  hpShowCutLines: boolean;
  hpStartCell: number; // 1-based start slot on first A4 sheet
  hpFillFullSheet: boolean; // When printing single label, fill whole sheet vs exact copies

  // Zebra Thermal Settings
  zebraPresetId: string;
  zebraCustomSize: {
    widthMm: number;
    heightMm: number;
    gapMm: number;
  };
  zebraDpi: ZebraDpi;
  zebraDarkness: number; // 0 - 30
  zebraSpeed: number; // 2 - 6 ips
  zebraMediaType: ZebraMediaType;
  zebraRotation: LabelRotation;
}
