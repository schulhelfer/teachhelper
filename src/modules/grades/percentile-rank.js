const PERCENTILE_RANK_IMAGE_WIDTH_PX = 1212;
const PERCENTILE_RANK_IMAGE_HEIGHT_PX = 405;
export const PERCENTILE_RANK_IMAGE_WIDTH_EMU = 5760000;
export const PERCENTILE_RANK_IMAGE_HEIGHT_EMU = Math.round(
  PERCENTILE_RANK_IMAGE_WIDTH_EMU
  * (PERCENTILE_RANK_IMAGE_HEIGHT_PX / PERCENTILE_RANK_IMAGE_WIDTH_PX)
);

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const BACKGROUND = "#ffffff";
const TEXT = "#1e252b";
const BAR_BACKGROUND = "#ccddec";
const BAR_DIVIDER = "#93abc3";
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

function drawGroupBrace(ctx, left, right, barTop) {
  const center = (left + right) / 2;
  const braceY = barTop - 19;
  const tipY = braceY - 18;

  ctx.beginPath();
  ctx.moveTo(left, barTop);
  ctx.quadraticCurveTo(left, braceY, left + 24, braceY);
  ctx.lineTo(center - 26, braceY);
  ctx.quadraticCurveTo(center - 8, braceY, center, tipY);
  ctx.quadraticCurveTo(center + 8, braceY, center + 26, braceY);
  ctx.lineTo(right - 24, braceY);
  ctx.quadraticCurveTo(right, braceY, right, barTop);
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = TEXT;
  ctx.font = `700 28px ${PERCENTILE_RANK_FONT_FAMILY}`;
  ctx.fillText("Gesamte Lerngruppe", center, tipY - 10);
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

function drawRankArrow(ctx, x, tipY, bottom) {
  const headBaseY = tipY + 14;
  const headHalfWidth = 10;

  ctx.strokeStyle = BLUE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, bottom);
  ctx.lineTo(x, headBaseY);
  ctx.stroke();

  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.moveTo(x, tipY);
  ctx.lineTo(x + headHalfWidth, headBaseY);
  ctx.lineTo(x - headHalfWidth, headBaseY);
  ctx.closePath();
  ctx.fill();
}

function drawExplanation(ctx, value, top, markerX) {
  const lines = [
    "Deine Leistung ist besser als die von",
    `${formatPercentileRank(value)} % der anderen Lernenden („Prozentrang“).`
  ];
  const horizontalPadding = 18;
  const lineHeight = 28;
  ctx.font = `400 28px ${PERCENTILE_RANK_FONT_FAMILY}`;
  const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
  const width = Math.ceil(textWidth) + horizontalPadding * 2;
  const radius = 12;
  const connectorInset = radius + 4;
  const centeredLeft = (PERCENTILE_RANK_IMAGE_WIDTH_PX - width) / 2;
  const minLeft = markerX - width + connectorInset;
  const maxLeft = markerX - connectorInset;
  const left = Math.min(Math.max(centeredLeft, minLeft), maxLeft);
  const centerX = left + width / 2;

  roundedRect(ctx, left, top, width, 72, radius);
  ctx.fillStyle = EXPLANATION_BACKGROUND;
  ctx.fill();
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = BLUE;
  ctx.textAlign = "center";
  lines.forEach((line, index) => {
    ctx.fillText(line, centerX, top + (index + 1) * lineHeight);
  });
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
  const scaleLabelY = barBottom + 37;
  const quartileLineHeight = 32;
  const markerX = barX + (value / 100) * barWidth;
  const markerY = barY + barHeight / 2;
  const markerRadius = 16;
  const markerOutlineWidth = 4;
  const arrowTipY = markerY + markerRadius + markerOutlineWidth / 2 + 5;
  const explanationTop = scaleLabelY + quartileLineHeight + 20;

  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = "center";
  drawGroupBrace(ctx, barX, barX + barWidth, barY);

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

  if (value > 0 && value < 100) {
    ctx.strokeStyle = BAR_DIVIDER;
    ctx.beginPath();
    ctx.moveTo(markerX, barY);
    ctx.lineTo(markerX, barBottom);
    ctx.stroke();
  }

  ctx.fillStyle = BAR_TEXT;
  ctx.font = `600 26px ${PERCENTILE_RANK_FONT_FAMILY}`;
  drawComparisonLabel(ctx, "Schlechtere Leistungen als Deine", barX, markerX, markerY + 9);
  drawComparisonLabel(ctx, "Bessere Leistungen als Deine", markerX, barX + barWidth, markerY + 9);

  drawRankArrow(ctx, markerX, arrowTipY, explanationTop);

  ctx.beginPath();
  ctx.arc(markerX, markerY, markerRadius, 0, Math.PI * 2);
  ctx.fillStyle = BLUE;
  ctx.fill();
  ctx.strokeStyle = BACKGROUND;
  ctx.lineWidth = markerOutlineWidth;
  ctx.stroke();

  ctx.font = `400 30px ${PERCENTILE_RANK_FONT_FAMILY}`;
  ticks.forEach(({ text, x }) => {
    drawLabelOverConnector(ctx, text, x, scaleLabelY);
  });

  ctx.font = `400 33px ${PERCENTILE_RANK_FONT_FAMILY}`;
  QUARTILE_LABELS.forEach((label, index) => {
    const x = barX + (index + 0.5) * quartileWidth;
    label.forEach((line, lineIndex) => {
      drawLabelOverConnector(ctx, line, x, scaleLabelY + lineIndex * quartileLineHeight);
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
