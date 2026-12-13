import { detectDelimiter, parseCSV } from "../../shared/csv.js";
import { FILE_LIMITS } from "../../shared/file-guards.js";
import { parseGradeBeValue } from "./grade-calculations.js";

export function decodeGradeBe2Csv(buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

export function parseGradeBe2Csv(text, participantIds, tasks) {
  const source = text.replace(/^\uFEFF/, "");
  const { rows } = parseCSV(source, {
    delimiter: detectDelimiter(source, 1),
    strictQuotes: true,
    maxRows: Math.max(FILE_LIMITS.CSV_MAX_ROWS, participantIds.length + 1),
    maxColumns: Math.max(FILE_LIMITS.CSV_MAX_COLUMNS, tasks.length)
  });
  const [header, ...dataRows] = rows;
  if (!header?.some((cell) => cell.trim())) {
    throw new Error("Die CSV braucht eine Kopfzeile mit den Aufgabenkennungen aus dem Erwartungshorizont.");
  }

  const tasksByLabel = new Map(tasks.map((task) => [task.label, task]));
  const seenHeaders = new Set();
  const columns = header.map((cell, index) => {
    const label = cell.trim();
    const task = tasksByLabel.get(label);
    if (!task) throw new Error(`CSV-Spalte ${index + 1} enthält eine unbekannte Aufgabenkennung „${label}“.`);
    if (seenHeaders.has(label)) throw new Error(`Die Aufgabenkennung „${label}“ kommt mehrfach vor.`);
    seenHeaders.add(label);
    return task;
  });

  if (dataRows.length !== participantIds.length) {
    throw new Error(`Die CSV enthält ${dataRows.length} Datenzeilen. Für die aktuelle Auswahl sind ${participantIds.length} Datenzeilen erforderlich.`);
  }

  return new Map(dataRows.map((row, index) => {
    const rowLabel = `CSV-Zeile ${index + 2}`;
    if (row.length > columns.length) throw new Error(`${rowLabel} enthält mehr Zellen als die Kopfzeile.`);
    const scores = new Map();
    columns.forEach(({ id, label, maxBe }, columnIndex) => {
      const { valid, value } = parseGradeBeValue(row[columnIndex]);
      if (!valid) throw new Error(`${rowLabel}, Aufgabe „${label}“ enthält ungültige BE2. Erlaubt sind nichtnegative Ganz- und Halbpunkte.`);
      if (value === null) return;
      if (!(maxBe > 0)) throw new Error(`${rowLabel}, Aufgabe „${label}“ hat keine gültigen BE1.`);
      if (value > maxBe) throw new Error(`${rowLabel}, Aufgabe „${label}“ enthält mehr BE2 als BE1.`);
      scores.set(id, value);
    });
    return [participantIds[index], scores];
  }));
}
