import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType, NotFoundException } from '@zxing/library';

type ScanArea = readonly [left: number, top: number, width: number, height: number];
const fullFrame: ScanArea = [0, 0, 1, 1];
const scanAreas: readonly ScanArea[] = [
  [0.2, 0.15, 0.6, 0.7],
  [0.3, 0.42, 0.35, 0.47],
  [0.2, 0.42, 0.6, 0.55],
];
const barcodeHints = new Map<DecodeHintType, unknown>([
  [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.ITF]],
]);

function createDetailedReader() {
  const hints = new Map(barcodeHints);
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints);
}

function drawScanArea(source: HTMLCanvasElement, canvas: HTMLCanvasElement, area: ScanArea, sideways: boolean) {
  const [left, top, widthRatio, heightRatio] = area;
  const { width: sourceWidth, height: sourceHeight } = source;
  const width = sourceWidth * widthRatio;
  const height = sourceHeight * heightRatio;
  const scale = Math.min(1, 1920 / Math.max(width, height));
  const outputWidth = Math.max(1, Math.round(width * scale));
  const outputHeight = Math.max(1, Math.round(height * scale));
  const canvasWidth = sideways ? outputHeight : outputWidth;
  const canvasHeight = sideways ? outputWidth : outputHeight;
  if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
  }
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Could not read the barcode frame');
  if (sideways) context.setTransform(0, 1, -1, 0, canvasWidth, 0);
  else context.resetTransform();
  context.drawImage(source, sourceWidth * left, sourceHeight * top, width, height, 0, 0, outputWidth, outputHeight);
}

function decodeAreas(reader: BrowserMultiFormatReader, source: HTMLCanvasElement, canvas: HTMLCanvasElement, areas: readonly ScanArea[]) {
  for (const area of areas) {
    for (const sideways of [false, true]) {
      drawScanArea(source, canvas, area, sideways);
      try {
        return reader.decodeFromCanvas(canvas);
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
      }
    }
  }
  throw new NotFoundException();
}

class LiveBarcodeReader extends BrowserMultiFormatReader {
  private readonly scanCanvas = document.createElement('canvas');
  private readonly detailedReader = createDetailedReader();
  private nextDetailedScan = 0;

  override decodeFromCanvas(frame: HTMLCanvasElement) {
    try {
      return super.decodeFromCanvas(frame);
    } catch (error) {
      if (!(error instanceof NotFoundException)) throw error;
    }

    drawScanArea(frame, this.scanCanvas, fullFrame, true);
    try {
      return super.decodeFromCanvas(this.scanCanvas);
    } catch (error) {
      const now = performance.now();
      if (!(error instanceof NotFoundException) || now < this.nextDetailedScan) throw error;
      // Inspect more scan lines and crop out surrounding graphics without doing it on every frame.
      this.nextDetailedScan = now + 500;
      return decodeAreas(this.detailedReader, frame, this.scanCanvas, [...scanAreas, fullFrame]);
    }
  }
}

export function createBarcodeReader() {
  return new LiveBarcodeReader(new Map(barcodeHints), { delayBetweenScanAttempts: 180 });
}

