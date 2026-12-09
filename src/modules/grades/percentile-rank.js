const PERCENTILE_RANK_IMAGE_WIDTH_PX = 1212;
const PERCENTILE_RANK_IMAGE_HEIGHT_PX = 470;
export const PERCENTILE_RANK_IMAGE_WIDTH_EMU = 5760000;
export const PERCENTILE_RANK_IMAGE_HEIGHT_EMU = Math.round(
  PERCENTILE_RANK_IMAGE_WIDTH_EMU
  * (PERCENTILE_RANK_IMAGE_HEIGHT_PX / PERCENTILE_RANK_IMAGE_WIDTH_PX)
);

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const BACKGROUND = "#ffffff";
const TEXT = "#1e252b";
const BAR_BACKGROUND = "#ccddec";
const BAR_TEXT = "#214564";
const BLUE = "#174b7d";
const BORDER = "#537fa9";
const EXPLANATION_BACKGROUND = "#deebf7";
const QUARTILE_LABELS = [
  ["Unteres", "Viertel"],
  ["Unteres", "Mittelfeld"],
  ["Oberes", "Mittelfeld"],
  ["Oberes", "Viertel"]
];
const PERCENTILE_RANK_FONT_FAMILY = "Calibri, 'Segoe UI', Arial, sans-serif";

export function clampPercentileRank(value, min = 0, max = 100) {
  const number = Number(value);
  if (Number.isNaN(number)) {
    return min;
  }
  return Math.min(Math.max(number, min), max);
}

export function formatPercentileRank(value) {
  const number = clampPercentileRank(value);
  return new Intl.NumberFormat("de-DE", {
    maximumFractionDigits: 1
  }).format(number);
}

function hasPngSignature(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < PNG_SIGNATURE.length) {
    return false;
  }
  return PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
}

function getCanvasDocument(options = {}) {
  const doc = options.document || (typeof document !== "undefined" ? document : null);
  if (!doc || typeof doc.createElement !== "function") {
    throw new Error("Die Prozentrang-Grafik konnte nicht erzeugt werden: Canvas ist nicht verfügbar.");
  }
  return doc;
}

function createCanvas(options = {}) {
  const canvas = options.canvas || getCanvasDocument(options).createElement("canvas");
  canvas.width = PERCENTILE_RANK_IMAGE_WIDTH_PX;
  canvas.height = PERCENTILE_RANK_IMAGE_HEIGHT_PX;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Die Prozentrang-Grafik konnte nicht erzeugt werden: Canvas-Kontext fehlt.");
  }
  return { canvas, ctx };
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(Number(radius) || 0, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawComparisonLabel(ctx, label, startX, endX, y) {
  const padding = 22;
  const maxWidth = endX - startX - padding * 2;
  const [firstWord, ...words] = label.split(" ");
  const lines = [firstWord];
  for (const word of words) {
    const lastIndex = lines.length - 1;
    const nextLine = `${lines[lastIndex]} ${word}`;
    if (ctx.measureText(nextLine).width <= maxWidth) {
      lines[lastIndex] = nextLine;
    } else {
      lines.push(word);
    }
  }
  if (lines.length > 3 || lines.some((line) => ctx.measureText(line).width > maxWidth)) {
    return;
  }
  const x = (startX + endX) / 2;
  const lineHeight = 29;
  const firstLineY = y - (lines.length - 1) * lineHeight / 2;
  lines.forEach((line, index) => {
    ctx.fillText(line, x, firstLineY + index * lineHeight);
  });
}

function drawLabelOverConnector(ctx, text, x, y) {
  const bounds = ctx.measureText(text);
  const padding = 4;
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(
    x - bounds.actualBoundingBoxLeft - padding,
    y - bounds.actualBoundingBoxAscent - padding,
    bounds.actualBoundingBoxLeft + bounds.actualBoundingBoxRight + padding * 2,
    bounds.actualBoundingBoxAscent + bounds.actualBoundingBoxDescent + padding * 2
  );
  ctx.fillStyle = TEXT;
  ctx.fillText(text, x, y);
}

function drawExplanation(ctx, value, top, markerX) {
  const width = 920;
  const radius = 12;
  const connectorInset = radius + 4;
  const centeredLeft = (PERCENTILE_RANK_IMAGE_WIDTH_PX - width) / 2;
  const minLeft = markerX - width + connectorInset;
  const maxLeft = markerX - connectorInset;
  const left = Math.min(Math.max(centeredLeft, minLeft), maxLeft);
  const centerX = left + width / 2;
  const boldFont = `700 28px ${PERCENTILE_RANK_FONT_FAMILY}`;
  const regularFont = `400 28px ${PERCENTILE_RANK_FONT_FAMILY}`;
  const takeaway = `${formatPercentileRank(value)} % der anderen Lernenden`;
  const suffix = " („Prozentrang“).";

  roundedRect(ctx, left, top, width, 96, radius);
  ctx.fillStyle = EXPLANATION_BACKGROUND;
  ctx.fill();
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = BLUE;
  ctx.textAlign = "center";
  ctx.font = boldFont;
  ctx.fillText("Deine Leistung ist besser als die von", centerX, top + 37);

  const takeawayWidth = ctx.measureText(takeaway).width;
  ctx.font = regularFont;
  const startX = centerX - (takeawayWidth + ctx.measureText(suffix).width) / 2;
  ctx.textAlign = "left";
  ctx.font = boldFont;
  ctx.fillText(takeaway, startX, top + 73);
  ctx.font = regularFont;
  ctx.fillText(suffix, startX + takeawayWidth, top + 73);
}

function drawPercentileRankCanvas(ctx, percentile) {
  const value = clampPercentileRank(percentile);
  const width = PERCENTILE_RANK_IMAGE_WIDTH_PX;
  const height = PERCENTILE_RANK_IMAGE_HEIGHT_PX;
  const barX = 76;
  const barWidth = width - barX * 2;
  const barY = 94;
  const barHeight = 104;
  const barBottom = barY + barHeight;
  const quartileWidth = barWidth / QUARTILE_LABELS.length;
  const ticks = [0, 25, 50, 75, 100].map((percent) => ({
    x: barX + (percent / 100) * barWidth,
    text: `${percent} %`
  }));
  const tickLength = 10;
  const markerX = barX + (value / 100) * barWidth;
  const markerY = barY + barHeight / 2;
  const explanationTop = 352;

  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = TEXT;
  ctx.font = `700 28px ${PERCENTILE_RANK_FONT_FAMILY}`;
  ctx.fillText("Deine Leistung im Vergleich zur Lerngruppe", 28, 40);

  ctx.textAlign = "center";
  ctx.fillStyle = BAR_BACKGROUND;
  ctx.fillRect(barX, barY, barWidth, barHeight);
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, barWidth, barHeight);
  ctx.beginPath();
  ticks.forEach(({ x }) => {
    ctx.moveTo(x, barBottom);
    ctx.lineTo(x, barBottom + tickLength);
  });
  ctx.stroke();

  ctx.fillStyle = BAR_TEXT;
  ctx.font = `600 26px ${PERCENTILE_RANK_FONT_FAMILY}`;
  drawComparisonLabel(ctx, "Schlechtere Leistung als du", barX, markerX, markerY + 9);
  drawComparisonLabel(ctx, "Bessere Leistung als du", markerX, barX + barWidth, markerY + 9);

  ctx.strokeStyle = BLUE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(markerX, markerY);
  ctx.lineTo(markerX, explanationTop);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(markerX, markerY, 16, 0, Math.PI * 2);
  ctx.fillStyle = BLUE;
  ctx.fill();
  ctx.strokeStyle = BACKGROUND;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = `400 30px ${PERCENTILE_RANK_FONT_FAMILY}`;
  ticks.forEach(({ text, x }) => {
    drawLabelOverConnector(ctx, text, x, barBottom + 37);
  });

  ctx.font = `400 33px ${PERCENTILE_RANK_FONT_FAMILY}`;
  QUARTILE_LABELS.forEach((label, index) => {
    const x = barX + (index + 0.5) * quartileWidth;
    label.forEach((line, lineIndex) => {
      drawLabelOverConnector(ctx, line, x, barBottom + 80 + lineIndex * 39);
    });
  });

  drawExplanation(ctx, value, explanationTop, markerX);
}

function isPercentileRankCanvasVisible(ctx, width = PERCENTILE_RANK_IMAGE_WIDTH_PX, height = PERCENTILE_RANK_IMAGE_HEIGHT_PX) {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    let visibleSamples = 0;
    for (let y = 0; y < height; y += 20) {
      for (let x = 0; x < width; x += 20) {
        const index = ((y * width) + x) * 4;
        const alpha = data[index + 3];
        const red = data[index];
        const green = data[index + 1];
        const blue = data[index + 2];
        if (alpha > 0 && (red < 245 || green < 245 || blue < 245)) {
          visibleSamples += 1;
          if (visibleSamples > 30) {
            return true;
          }
        }
      }
    }
    return false;
  } catch (_error) {
    return false;
  }
}

async function canvasToPngBytes(canvas) {
  if (typeof canvas.toBlob !== "function") {
    throw new Error("Die Prozentrang-Grafik konnte nicht als PNG erzeugt werden: Canvas.toBlob fehlt.");
  }
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  if (!blob) {
    throw new Error("Die Prozentrang-Grafik konnte nicht als PNG erzeugt werden.");
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (!hasPngSignature(bytes)) {
    throw new Error("Die Prozentrang-Grafik wurde nicht als gültiges PNG erzeugt.");
  }
  return bytes;
}

export async function renderPercentileRankPng(percentile, options = {}) {
  const { canvas, ctx } = createCanvas(options);
  drawPercentileRankCanvas(ctx, percentile);
  if (!isPercentileRankCanvasVisible(ctx, canvas.width, canvas.height)) {
    throw new Error("Die Prozentrang-Grafik wurde leer gerendert.");
  }
  return canvasToPngBytes(canvas);
}
