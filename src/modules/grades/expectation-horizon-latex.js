import { formatGradeSubTaskLetter } from "../../shared/school-data/grade-test-tasks.js";

const EXPECTATION_HORIZON_LATEX_SOLUTION_START = "\uE000";
const EXPECTATION_HORIZON_LATEX_SOLUTION_END = "\uE001";
const EXPECTATION_HORIZON_LATEX_LINE_BREAK = "\uE002";
const EXPECTATION_HORIZON_LATEX_INLINE_SOLUTION_START = "\uE003";
const EXPECTATION_HORIZON_LATEX_INLINE_SOLUTION_END = "\uE004";
const EXPECTATION_HORIZON_LATEX_MARKER_PATTERN = /[\uE000-\uE004]/g;
const EXPECTATION_HORIZON_LATEX_TASK_ARGUMENT_DELIMITERS = { "[": "]", "(": ")", "{": "}" };
const EXPECTATION_HORIZON_LATEX_CHECKBOX = /\\squareX\s*\{\s*([WF])\s*\}/;
const EXPECTATION_HORIZON_LATEX_TEXT_CHECKBOXES = new RegExp(EXPECTATION_HORIZON_LATEX_CHECKBOX.source, "g");
const EXPECTATION_HORIZON_LATEX_MATH_CHECKBOX = new RegExp(`^${EXPECTATION_HORIZON_LATEX_CHECKBOX.source}$`);

function findExpectationHorizonLatexMatchingBrace(text, openIndex) {
  let depth = 0;
  for (let index = openIndex; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\\" && index + 1 < text.length) {
      index += 1;
      continue;
    }
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  return -1;
}

function replaceExpectationHorizonLatexCommandArgument(text, command, prefix = "") {
  const needle = `\\${command}{`;
  let result = "";
  let cursor = 0;
  while (cursor < text.length) {
    const index = text.indexOf(needle, cursor);
    if (index < 0) {
      result += text.slice(cursor);
      break;
    }
    result += text.slice(cursor, index);
    const openIndex = index + needle.length - 1;
    const closeIndex = findExpectationHorizonLatexMatchingBrace(text, openIndex);
    if (closeIndex < 0) {
      result += text.slice(index, index + needle.length);
      cursor = index + needle.length;
      continue;
    }
    result += `${prefix}${text.slice(openIndex + 1, closeIndex)}`;
    cursor = closeIndex + 1;
  }
  return result;
}

function removeExpectationHorizonLatexEnvironmentWithContent(text, environmentName) {
  const name = String(environmentName || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`\\\\begin\\{${name}\\}(?:\\s*\\[[^\\]]*\\]|\\s*\\([^)]*\\)|\\s*\\{[^{}]*\\})*[\\s\\S]*?\\\\end\\{${name}\\}`, "g");
  return String(text || "").replace(pattern, " ");
}

function stripExpectationHorizonLatexEnvironmentMarkers(text, environmentName, beginReplacement = " ", endReplacement = " ") {
  const name = String(environmentName || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const beginPattern = new RegExp(`\\\\begin\\{${name}\\}(?:\\s*\\[[^\\]]*\\]|\\s*\\([^)]*\\)|\\s*\\{[^{}]*\\})*`, "g");
  const endPattern = new RegExp(`\\\\end\\{${name}\\}`, "g");
  return String(text || "")
    .replace(beginPattern, beginReplacement)
    .replace(endPattern, endReplacement);
}

export function findExpectationHorizonLatexMatchingDelimiter(text, openIndex, openChar, closeChar) {
  let depth = 0;
  for (let index = openIndex; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\\" && index + 1 < text.length) {
      index += 1;
      continue;
    }
    if (char === openChar) {
      depth += 1;
    } else if (char === closeChar) {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  return -1;
}

function removeExpectationHorizonLatexCommandWithArguments(text, command) {
  const source = String(text || "");
  const needle = `\\${command}`;
  let result = "";
  let cursor = 0;
  while (cursor < source.length) {
    const index = source.indexOf(needle, cursor);
    if (index < 0) {
      result += source.slice(cursor);
      break;
    }
    result += source.slice(cursor, index);
    let next = index + needle.length;
    if (/[a-zA-Z]/.test(source[next] || "")) {
      result += source.slice(index, next);
      cursor = next;
      continue;
    }
    if (source[next] === "*") {
      next += 1;
    }
    while (next < source.length) {
      while (next < source.length && /\s/.test(source[next])) {
        next += 1;
      }
      const char = source[next];
      if (char === "[") {
        const close = findExpectationHorizonLatexMatchingDelimiter(source, next, "[", "]");
        next = close >= 0 ? close + 1 : next + 1;
        continue;
      }
      if (char === "{") {
        const close = findExpectationHorizonLatexMatchingBrace(source, next);
        next = close >= 0 ? close + 1 : next + 1;
        continue;
      }
      if (char === "(") {
        const close = findExpectationHorizonLatexMatchingDelimiter(source, next, "(", ")");
        next = close >= 0 ? close + 1 : next + 1;
        continue;
      }
      break;
    }
    result += " ";
    cursor = next;
  }
  return result;
}

function normalizeExpectationHorizonLatexCellText(text, options = {}) {
  const keepEmptyLines = options.keepEmptyLines === true;
  const trimEdges = options.trimEdges !== false;
  const lines = String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .split("\n")
    .map((line) => line.trim());
  const normalizedLines = keepEmptyLines ? lines : lines.filter(Boolean);
  const normalized = normalizedLines.join("\n");
  return trimEdges ? normalized.trim() : normalized;
}

function skipExpectationHorizonLatexOptionalArguments(source, start, delimiters = { "[": "]" }) {
  let next = start;
  while (next < source.length) {
    let probe = next;
    while (probe < source.length && /\s/.test(source[probe])) {
      probe += 1;
    }
    const openChar = source[probe];
    const closeChar = delimiters[openChar];
    if (!closeChar) {
      break;
    }
    const close = findExpectationHorizonLatexMatchingDelimiter(source, probe, openChar, closeChar);
    if (close < 0) {
      break;
    }
    next = close + 1;
  }
  return next;
}

export function stripExpectationHorizonLatexComments(text) {
  return String(text || "").replace(/\\[^\n]|%[^\n]*/g, (token) => token.startsWith("%") ? "" : token);
}

export function extractExpectationHorizonLatexFormalData(text) {
  const source = stripExpectationHorizonLatexComments(String(text || "").replace(/\r\n?/g, "\n"));
  const argumentStart = /\s*\{/y;
  for (const match of source.matchAll(/\\Klausurkopf(?![a-zA-Z])/g)) {
    if (isExpectationHorizonLatexEscapedAt(source, match.index)) continue;
    const args = [];
    argumentStart.lastIndex = match.index + match[0].length;
    while (args.length < 5 && argumentStart.test(source)) {
      const start = argumentStart.lastIndex;
      const end = findExpectationHorizonLatexMatchingBrace(source, start - 1);
      if (end < 0) break;
      args.push(source.slice(start, end).trim());
      argumentStart.lastIndex = end + 1;
    }
    if (args.length !== 5) continue;
    const makeupMarker = /\(\s*NT\s*\)/;
    const number = args[0].replace(makeupMarker, "").trim().match(/^(?:\d{1,2}\s*-\s*)*(\d{1,2})$/)?.[1];
    const assessmentNumber = number === undefined ? null : Number(number);
    const topic = cleanExpectationHorizonLatexSegment(args[2].replace(/\s+/g, " "));
    const examDurationMinutes = /^\d{1,3}$/.test(args[4]) && Number(args[4]) > 0 ? Number(args[4]) : null;
    const isMakeupAssessment = makeupMarker.test(args[0]);
    return assessmentNumber !== null || topic || examDurationMinutes !== null || isMakeupAssessment
      ? { assessmentNumber, topic, examDurationMinutes, isMakeupAssessment }
      : null;
  }
  return null;
}

function scanExpectationHorizonLatexTaskLists(source, options) {
  const tokens = /\\(?:(begin|end)\s*\{([^{}\s]+)\}|([a-zA-Z]+)\*?|[^\n])|\$\$?|[{}]/g;
  const parts = [[]];
  const itemRanges = [[]];
  const environments = [];
  const solutionLists = [];
  const standaloneLists = [];
  let cursor = 0;
  let braceDepth = 0;
  let mathEnd = "";
  let foundTask = false;
  let inTask = false;
  let partLength = 0;
  let firstTaskStart = 0;
  let closedTaskList = false;
  let solutionEnvironment = null;
  const append = (end) => {
    const part = parts.at(-1);
    const start = partLength + Number(part.length > 0);
    part.push(source.slice(cursor, end));
    partLength = start + end - cursor;
    if (inTask) itemRanges.at(-1).push([start, partLength]);
  };
  const collectSolutionList = (start, content, end, command) => {
    const list = scanExpectationHorizonLatexTaskLists(content);
    if (!list.closedTaskList) return;
    const solution = { parts: list.parts, itemRanges: list.itemRanges, command };
    if (!foundTask) {
      standaloneLists.push({ ...solution, start, end });
      return;
    }
    append(start);
    solutionLists.push(solution);
    cursor = end;
  };
  for (const match of source.matchAll(tokens)) {
    if (match.index < cursor) continue;
    const [token, boundary, environment, command] = match;
    if (mathEnd) {
      if (token === mathEnd) mathEnd = "";
      continue;
    }
    if (token.startsWith("$") || token === "\\(" || token === "\\[") {
      mathEnd = token === "\\(" ? "\\)" : token === "\\[" ? "\\]" : token;
      continue;
    }
    if (token === "{" || token === "}") {
      braceDepth += token === "{" ? 1 : -1;
      continue;
    }
    if (braceDepth) continue;

    const atTop = environments.length === 0;
    const insideTopTaskList = environments.length === 1 && environments[0] === "tasks";
    const tokenEnd = match.index + token.length;
    const followsTaskList = closedTaskList && foundTask;
    if (options && atTop && (
      (command === "liniert" && (followsTaskList || !foundTask))
      || (command === "lsg" && followsTaskList && options.includeSolutions === true)
    )) {
      const argument = readExpectationHorizonLatexSolutionArgument(source, tokenEnd);
      if (argument) collectSolutionList(match.index, argument.content, argument.end, command);
    }
    if (followsTaskList && options?.includeSolutions === true) {
      if (atTop && boundary === "begin" && environment === "lsg") {
        solutionEnvironment = { start: match.index, contentStart: skipExpectationHorizonLatexOptionalArguments(source, tokenEnd) };
      }
      if (solutionEnvironment && boundary === "end" && environment === "lsg" && environments.length === 1 && environments[0] === "lsg") {
        collectSolutionList(solutionEnvironment.start, source.slice(solutionEnvironment.contentStart, match.index), tokenEnd, "lsg");
        solutionEnvironment = null;
      }
    }

    const startsList = boundary === "begin" && environment === "tasks" && atTop;
    const endsList = boundary === "end" && environment === "tasks" && insideTopTaskList;
    if (endsList) closedTaskList = true;
    if (boundary === "begin") environments.push(environment);
    if (boundary === "end" && environments.at(-1) === environment) environments.pop();

    const startsTask = command === "task" && (atTop || insideTopTaskList);
    if (!startsList && !endsList && !startsTask) continue;
    append(match.index);
    cursor = tokenEnd;
    if (startsList) {
      inTask = false;
      cursor = skipExpectationHorizonLatexOptionalArguments(source, cursor, EXPECTATION_HORIZON_LATEX_TASK_ARGUMENT_DELIMITERS);
    }
    if (startsTask) {
      if (foundTask) {
        parts.push([]);
        itemRanges.push([]);
        partLength = 0;
      } else {
        firstTaskStart = partLength + 1;
      }
      foundTask = true;
      inTask = true;
      cursor = skipExpectationHorizonLatexOptionalArguments(source, cursor);
    }
    if (endsList) inTask = false;
  }
  append(source.length);
  return {
    parts: foundTask ? parts.map((part) => part.join("\n")) : [],
    itemRanges: foundTask ? itemRanges : [],
    firstTaskStart,
    solutionLists,
    standaloneLists,
    closedTaskList
  };
}

export function splitExpectationHorizonLatexSubTasks(source, options = {}) {
  return inspectExpectationHorizonLatexSubTasks(source, options).parts;
}

export function inspectExpectationHorizonLatexSubTasks(source, options = {}) {
  const { parts, itemRanges, firstTaskStart, solutionLists, standaloneLists } = scanExpectationHorizonLatexTaskLists(source, options);
  const introduction = parts.length > 1 ? parts[0].slice(0, firstTaskStart) : "";
  if (introduction) {
    parts[0] = parts[0].slice(firstTaskStart);
    itemRanges[0] = itemRanges[0].map(([start, end]) => [start - firstTaskStart, end - firstTaskStart]);
  }
  const appendSolution = (index, solution, ranges, command) => {
    const prefix = `\n\\${command}{`;
    if (command === "liniert") {
      const offset = parts[index].length + prefix.length;
      itemRanges[index].push(...ranges.map(([start, end]) => [offset + start, offset + end]));
    }
    parts[index] += `${prefix}${solution}}`;
  };
  if (!parts.length) {
    let cursor = 0;
    for (const list of standaloneLists) {
      const hasItems = list.parts.some((part, index) => findExpectationHorizonLatexItemLists(part, list.itemRanges[index]).length);
      if (!hasItems) continue;
      list.parts.forEach((solution, index) => {
        parts.push(index === 0 ? source.slice(cursor, list.start) : "");
        itemRanges.push([]);
        appendSolution(parts.length - 1, solution, list.itemRanges[index], list.command);
      });
      cursor = list.end;
    }
    if (parts.length) parts[parts.length - 1] += `\n${source.slice(cursor)}`;
  }
  for (const { parts: solutions, itemRanges: solutionRanges, command } of solutionLists) {
    if (solutions.length !== parts.length) {
      if (options.includeSolutions !== true) continue;
      const taskLabel = parts.length === 1 ? "Teilaufgabe" : "Teilaufgaben";
      const solutionLabel = solutions.length === 1 ? "Lösungseintrag" : "Lösungseinträge";
      throw new Error(`Aufgabe ${options.taskNumber ?? 1} enthält ${parts.length} ${taskLabel} und ${solutions.length} ${solutionLabel}. Bitte die LaTeX-Listen abgleichen.`);
    }
    solutions.forEach((solution, index) => appendSolution(index, solution, solutionRanges[index], command));
  }
  return { parts, itemRanges, introduction };
}

function scanExpectationHorizonLatexItemLists(source, insideLiniert) {
  const tokens = /\\(?:(begin|end)\s*\{([^{}\s]+)\}|([a-zA-Z]+)\*?|[^\n])|\$\$?|[{}]/g;
  const environments = [];
  const lists = [];
  let list = null;
  let braceDepth = 0;
  let mathEnd = "";
  let cursor = 0;
  const finishItem = (end) => {
    if (list.itemStart !== null) list.items.push(source.slice(list.itemStart, end));
  };
  for (const match of source.matchAll(tokens)) {
    if (match.index < cursor) continue;
    const [token, boundary, environment, command] = match;
    if (mathEnd) {
      if (token === mathEnd) mathEnd = "";
      continue;
    }
    if (token.startsWith("$") || token === "\\(" || token === "\\[") {
      mathEnd = token === "\\(" ? "\\)" : token === "\\[" ? "\\]" : token;
      continue;
    }
    if (token === "{" || token === "}") {
      braceDepth += token === "{" ? 1 : -1;
      continue;
    }
    if (braceDepth) continue;
    const tokenEnd = match.index + token.length;
    if (boundary === "begin") {
      if (environment === "itemize" && environments.every((name) => name === "minipage")) {
        list = { start: match.index, depth: environments.length + 1, items: [], itemStart: null };
        cursor = skipExpectationHorizonLatexOptionalArguments(source, tokenEnd);
      }
      environments.push(environment);
    } else if (boundary === "end" && environments.at(-1) === environment) {
      if (list && environment === "itemize" && environments.length === list.depth) {
        finishItem(match.index);
        if (list.items.length) lists.push({ start: list.start, end: tokenEnd, items: list.items });
        list = null;
      }
      environments.pop();
    } else if (list && command === "item" && environments.length === list.depth) {
      finishItem(match.index);
      list.itemStart = skipExpectationHorizonLatexOptionalArguments(source, tokenEnd);
      cursor = list.itemStart;
    } else if (command === "lsg" || command === "liniert") {
      const argument = readExpectationHorizonLatexSolutionArgument(source, tokenEnd);
      if (!argument) continue;
      if (command === "liniert" && !insideLiniert && !list && environments.every((name) => name === "minipage")) {
        const criteria = scanExpectationHorizonLatexItemLists(argument.content, true);
        for (const { start, end, items } of criteria) {
          lists.push({
            start: argument.contentStart + start,
            end: argument.contentStart + end,
            items,
            insideLiniert: true
          });
        }
      }
      cursor = argument.end;
    }
  }
  return lists;
}

export function findExpectationHorizonLatexItemLists(source, ranges) {
  const lists = scanExpectationHorizonLatexItemLists(source, false);
  return ranges ? lists.filter(({ start, end }) => ranges.some(([from, to]) => start >= from && end <= to)) : lists;
}

function readExpectationHorizonLatexSolutionArgument(source, start) {
  let openIndex = skipExpectationHorizonLatexOptionalArguments(source, start);
  while (openIndex < source.length && /\s/.test(source[openIndex])) {
    openIndex += 1;
  }
  const closeIndex = source[openIndex] === "{" ? findExpectationHorizonLatexMatchingBrace(source, openIndex) : -1;
  if (closeIndex < 0) return null;
  return {
    content: source.slice(openIndex + 1, closeIndex),
    contentStart: openIndex + 1,
    end: skipExpectationHorizonLatexOptionalArguments(source, closeIndex + 1)
  };
}

function processExpectationHorizonLatexSolutionCommands(text, includeSolutions, { inline = false } = {}) {
  const source = String(text || "");
  const commandPattern = inline
    ? /\\luecke(?![a-zA-Z])/g
    : (includeSolutions ? /\\(?:lsg|liniert)(?![a-zA-Z])/g : /\\liniert(?![a-zA-Z])/g);
  const startMarker = inline ? EXPECTATION_HORIZON_LATEX_INLINE_SOLUTION_START : EXPECTATION_HORIZON_LATEX_SOLUTION_START;
  const endMarker = inline ? EXPECTATION_HORIZON_LATEX_INLINE_SOLUTION_END : EXPECTATION_HORIZON_LATEX_SOLUTION_END;
  let result = "";
  let cursor = 0;
  let mathStart = null;
  let mathEnd = null;
  let mathCursor = 0;
  for (const match of source.matchAll(commandPattern)) {
    const index = match.index;
    if (index < cursor || isExpectationHorizonLatexEscapedAt(source, index)) {
      continue;
    }
    const argument = readExpectationHorizonLatexSolutionArgument(source, index + match[0].length);
    if (!argument) {
      continue;
    }
    while (inline && mathCursor <= index) {
      mathStart = findExpectationHorizonLatexMathStart(source, mathCursor);
      mathEnd = findExpectationHorizonLatexMathEnd(source, mathStart);
      mathCursor = mathEnd?.after ?? source.length;
    }
    const insideMath = mathEnd && mathStart.index < index && argument.end <= mathEnd.index;
    result += source.slice(cursor, index);
    if (includeSolutions) {
      result += insideMath ? `{${argument.content}}` : startMarker + argument.content + endMarker;
    } else {
      result += " ";
    }
    cursor = argument.end;
  }
  return result + source.slice(cursor);
}

function formatExpectationHorizonLatexTableRows(source) {
  const tokens = /\\(?:\\\*?|[^\n])|\$\$?|[{}&]/g;
  const rows = [];
  let cells = [];
  let cellStart = 0;
  let braceDepth = 0;
  let mathEnd = "";
  const addCell = (end) => cells.push(source.slice(cellStart, end).replace(/\s+/g, " ").trim());
  const addRow = () => {
    const [statement, ...options] = cells.filter(Boolean);
    if (statement) rows.push(options.length ? `${statement} – ${options.join(" · ")}` : statement);
    cells = [];
  };
  for (const match of source.matchAll(tokens)) {
    if (match.index < cellStart) continue;
    const [token] = match;
    if (mathEnd) {
      if (token === mathEnd) mathEnd = "";
      continue;
    }
    if (token.startsWith("$") || token === "\\(" || token === "\\[") {
      mathEnd = token === "\\(" ? "\\)" : token === "\\[" ? "\\]" : token;
    } else if (token === "{" || token === "}") {
      braceDepth += token === "{" ? 1 : -1;
    } else if (!braceDepth && token === "&") {
      addCell(match.index);
      cellStart = match.index + token.length;
    } else if (!braceDepth && token.startsWith("\\\\")) {
      addCell(match.index);
      addRow();
      cellStart = skipExpectationHorizonLatexOptionalArguments(source, match.index + token.length);
    }
  }
  addCell(source.length);
  addRow();
  return rows.join("\n");
}

function formatExpectationHorizonLatexTables(source) {
  const boundaries = /\\(begin|end)\s*\{tabular\}/g;
  let result = "";
  let cursor = 0;
  let depth = 0;
  let opening = null;
  for (const match of source.matchAll(boundaries)) {
    if (isExpectationHorizonLatexEscapedAt(source, match.index)) continue;
    if (match[1] === "begin") {
      opening = depth === 0 ? match : null;
      depth += 1;
      continue;
    }
    if (!depth) continue;
    depth -= 1;
    if (depth || !opening) continue;
    const body = source.slice(opening.index + opening[0].length, match.index);
    const specification = body.slice(skipExpectationHorizonLatexOptionalArguments(body, 0)).trimStart();
    const end = specification.startsWith("{") ? findExpectationHorizonLatexMatchingBrace(specification, 0) : -1;
    if (end < 0) continue;
    result += `${source.slice(cursor, opening.index)}\n${formatExpectationHorizonLatexTableRows(specification.slice(end + 1))}\n`;
    cursor = match.index + match[0].length;
  }
  return result + source.slice(cursor);
}

function formatExpectationHorizonLatexLists(source) {
  const listToken = /\\(?:(begin|end)\{(tasks|itemize|enumerate|description)\}|(item|task)(?![a-zA-Z]))/g;
  const taskIndices = [0];
  let result = "";
  let cursor = 0;
  for (const match of source.matchAll(listToken)) {
    if (match.index < cursor || isExpectationHorizonLatexEscapedAt(source, match.index)) {
      continue;
    }
    const [, boundary, environment, command] = match;
    result += source.slice(cursor, match.index);
    cursor = match.index + match[0].length;
    const isTaskList = environment === "tasks";
    if (boundary === "begin" || command) {
      const delimiters = isTaskList || command === "task" ? EXPECTATION_HORIZON_LATEX_TASK_ARGUMENT_DELIMITERS : undefined;
      cursor = skipExpectationHorizonLatexOptionalArguments(source, cursor, delimiters);
    }
    if (command) {
      while (cursor < source.length && /\s/.test(source[cursor])) {
        cursor += 1;
      }
    }
    if (isTaskList && boundary === "begin") {
      taskIndices.push(0);
    } else if (isTaskList && taskIndices.length > 1) {
      taskIndices.pop();
    }
    if (command === "task") {
      const level = taskIndices.length - 1;
      const letter = formatGradeSubTaskLetter(taskIndices[level]);
      taskIndices[level] += 1;
      result += `\n(${letter}) `;
    } else {
      result += command === "item" ? "\n- " : "\n";
    }
  }
  return result + source.slice(cursor);
}

function preprocessExpectationHorizonLatexTask(text, includeSolutions = false) {
  let result = String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(EXPECTATION_HORIZON_LATEX_MARKER_PATTERN, "");
  result = removeExpectationHorizonLatexEnvironmentWithContent(result, "framed");
  if (includeSolutions) {
    result = stripExpectationHorizonLatexEnvironmentMarkers(
      result,
      "lsg",
      EXPECTATION_HORIZON_LATEX_SOLUTION_START,
      EXPECTATION_HORIZON_LATEX_SOLUTION_END
    );
  } else {
    result = removeExpectationHorizonLatexEnvironmentWithContent(result, "lsg");
    result = removeExpectationHorizonLatexCommandWithArguments(result, "lsg");
  }
  result = processExpectationHorizonLatexSolutionCommands(result, includeSolutions);
  result = processExpectationHorizonLatexSolutionCommands(result, includeSolutions, { inline: true });
  result = removeExpectationHorizonLatexEnvironmentWithContent(result, "tikzpicture");
  result = stripExpectationHorizonLatexEnvironmentMarkers(result, "minipage");
  result = removeExpectationHorizonLatexCommandWithArguments(result, "includegraphics");
  result = formatExpectationHorizonLatexTables(result);
  result = formatExpectationHorizonLatexLists(result);
  return normalizeExpectationHorizonLatexCellText(result)
    .split("\n")
    .join(`\n${EXPECTATION_HORIZON_LATEX_LINE_BREAK}\n`);
}

function isExpectationHorizonLatexEscapedAt(text, index) {
  let slashCount = 0;
  for (let cursor = index - 1; cursor >= 0 && text[cursor] === "\\"; cursor -= 1) {
    slashCount += 1;
  }
  return slashCount % 2 === 1;
}

function findExpectationHorizonLatexMathStart(text, cursor = 0) {
  const source = String(text || "");
  for (let index = cursor; index < source.length; index += 1) {
    if (source[index] === "$" && !isExpectationHorizonLatexEscapedAt(source, index)) {
      return {
        index,
        contentStart: index + 1,
        delimiter: "$",
        closeChar: "$"
      };
    }
    if (
      source[index] === "\\"
      && !isExpectationHorizonLatexEscapedAt(source, index)
      && (source[index + 1] === "(" || source[index + 1] === "[")
    ) {
      return {
        index,
        contentStart: index + 2,
        delimiter: source[index + 1],
        closeChar: source[index + 1] === "(" ? ")" : "]"
      };
    }
  }
  return null;
}

function findExpectationHorizonLatexMathEnd(text, start) {
  const source = String(text || "");
  if (!start) {
    return null;
  }
  if (start.delimiter === "$") {
    for (let index = start.contentStart; index < source.length; index += 1) {
      if (source[index] === "$" && !isExpectationHorizonLatexEscapedAt(source, index)) {
        return { index, after: index + 1 };
      }
    }
    return null;
  }
  for (let index = start.contentStart; index < source.length - 1; index += 1) {
    if (
      source[index] === "\\"
      && !isExpectationHorizonLatexEscapedAt(source, index)
      && source[index + 1] === start.closeChar
    ) {
      return { index, after: index + 2 };
    }
  }
  return null;
}

function splitExpectationHorizonLatexMathPieces(text) {
  const source = String(text || "");
  const pieces = [];
  let cursor = 0;
  while (cursor < source.length) {
    const start = findExpectationHorizonLatexMathStart(source, cursor);
    if (!start) {
      pieces.push({ text: source.slice(cursor), math: false });
      break;
    }
    const end = findExpectationHorizonLatexMathEnd(source, start);
    if (!end) {
      pieces.push({ text: source.slice(cursor), math: false });
      break;
    }
    if (start.index > cursor) {
      pieces.push({ text: source.slice(cursor, start.index), math: false });
    }
    pieces.push({ text: source.slice(start.contentStart, end.index), math: true });
    cursor = end.after;
  }
  return pieces;
}

function splitExpectationHorizonLatexSolutionSegments(text) {
  const segments = [];
  let blockDepth = 0;
  let inlineDepth = 0;
  let current = "";
  const flush = () => {
    if (!current) {
      return;
    }
    const blockSolution = blockDepth > 0;
    const solution = blockSolution || inlineDepth > 0;
    const previous = segments[segments.length - 1];
    if (previous && previous.solution === solution && previous.blockSolution === blockSolution) {
      previous.text += current;
    } else {
      segments.push({ text: current, solution, blockSolution });
    }
    current = "";
  };
  for (const char of String(text || "")) {
    if (char === EXPECTATION_HORIZON_LATEX_SOLUTION_START) {
      flush();
      blockDepth += 1;
    } else if (char === EXPECTATION_HORIZON_LATEX_SOLUTION_END) {
      flush();
      blockDepth = Math.max(0, blockDepth - 1);
    } else if (char === EXPECTATION_HORIZON_LATEX_INLINE_SOLUTION_START) {
      flush();
      inlineDepth += 1;
    } else if (char === EXPECTATION_HORIZON_LATEX_INLINE_SOLUTION_END) {
      flush();
      inlineDepth = Math.max(0, inlineDepth - 1);
    } else {
      current += char;
    }
  }
  flush();
  return segments;
}

function cleanExpectationHorizonLatexSegment(text, options = {}) {
  let result = String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\\\\\*?(?:\[[^\]]*\])?|\\(?:newline|par)(?![a-zA-Z])/g, `\n${EXPECTATION_HORIZON_LATEX_LINE_BREAK}\n`);
  const argumentCommands = ["textbf", "textit", "textsc", "texttt"];
  for (let pass = 0; pass < 8; pass += 1) {
    const before = result;
    argumentCommands.forEach((command) => {
      result = replaceExpectationHorizonLatexCommandArgument(result, command);
    });
    if (result === before) {
      break;
    }
  }
  const cleaned = result
    .replace(/\\begin\{[^}]+\}/g, " ")
    .replace(/\\end\{[^}]+\}/g, " ")
    .replace(EXPECTATION_HORIZON_LATEX_TEXT_CHECKBOXES, (command, status) => formatExpectationHorizonLatexCheckbox(status, options.includeSolutions))
    .replace(/\\&/g, "&")
    .replace(/\\glqq(?![a-zA-Z])(?:\{\})?[ \t]*/g, "„")
    .replace(/\\grqq(?![a-zA-Z])(?:\{\})?(?:[ \t]+(?=[.,;:!?…)\]]))?/g, "“")
    .replace(/\\[a-zA-Z]+\*?(?:\s*\[[^\]]*\]|\s*\{[^{}]*\})*/g, " ")
    .replace(/\\./g, " ")
    .replace(/[{}]/g, "");
  const normalized = normalizeExpectationHorizonLatexCellText(cleaned);
  if (options.trim === false && normalized) {
    const prefix = /^\s/.test(cleaned) ? " " : "";
    const suffix = /\s$/.test(cleaned) ? " " : "";
    return `${prefix}${normalized}${suffix}`;
  }
  return normalized;
}

function formatExpectationHorizonLatexCheckbox(status, includeSolutions) {
  return includeSolutions && status === "W" ? "☒" : "☐";
}

function appendExpectationHorizonLatexTaskRun(runs, text, options = {}) {
  const rawValue = String(text || "");
  const normalized = normalizeExpectationHorizonLatexCellText(rawValue);
  let value = options.preserveOuterSpaces === true && normalized
    ? `${/^\s/.test(rawValue) ? " " : ""}${normalized}${/\s$/.test(rawValue) ? " " : ""}`
    : normalized;
  if (!value) {
    return;
  }
  const previous = runs[runs.length - 1];
  const nextRun = {
    text: value,
    italic: options.italic === true,
    math: options.math === true,
    paragraphBreak: options.paragraphBreak === true,
    list: options.list || ""
  };
  if (previous && !nextRun.list) {
    const previousText = String(previous.text || "");
    const nextText = String(nextRun.text || "");
    const previousEnd = previousText.match(/\S(?=\s*$)/u)?.[0] || "";
    const nextStart = nextText.match(/^\s*(\S)/u)?.[1] || "";
    const shouldInsertSpace = Boolean(
      previousEnd
      && nextStart
      && !/\s$/.test(previousText)
      && !/^\s/.test(nextText)
      && !/[\[({/„]/u.test(previousEnd)
      && previousEnd !== "-"
      && nextStart !== "-"
      && !/[.,;:!?)“]/u.test(nextStart)
      && !(previous.math && nextRun.math)
    );
    if (shouldInsertSpace) {
      if (previous.math && !nextRun.math) {
        value = ` ${value}`;
        nextRun.text = value;
      } else {
        previous.text += " ";
      }
    }
  }
  if (
    previous
    && previous.italic === nextRun.italic
    && previous.math === nextRun.math
    && previous.paragraphBreak === nextRun.paragraphBreak
    && previous.list === nextRun.list
    && !nextRun.paragraphBreak
    && !nextRun.list
    && !nextRun.math
  ) {
    previous.text += nextRun.text;
    return;
  }
  runs.push(nextRun);
}

function trimExpectationHorizonLatexTaskRuns(runs) {
  const trimmedRuns = (Array.isArray(runs) ? runs : [])
    .map((run) => ({ ...run, text: String(run?.text || "") }));
  while (trimmedRuns.length && !trimmedRuns[0].math && !trimmedRuns[0].text.trim()) {
    trimmedRuns.shift();
  }
  while (trimmedRuns.length) {
    const first = trimmedRuns[0];
    if (first.math) {
      break;
    }
    const text = first.text.replace(/^\s+/, "");
    if (text) {
      first.text = text;
      first.paragraphBreak = false;
      break;
    }
    trimmedRuns.shift();
  }
  while (trimmedRuns.length && !trimmedRuns[trimmedRuns.length - 1].math && !trimmedRuns[trimmedRuns.length - 1].text.trim()) {
    trimmedRuns.pop();
  }
  while (trimmedRuns.length) {
    const last = trimmedRuns[trimmedRuns.length - 1];
    if (last.math) {
      break;
    }
    const text = last.text.replace(/\s+$/, "");
    if (text) {
      last.text = text;
      break;
    }
    trimmedRuns.pop();
  }
  return trimmedRuns;
}

export function cleanExpectationHorizonLatexTask(text, options = {}) {
  const includeSolutions = options.includeSolutions === true;
  const runs = [];
  let lastContentWasBlockSolution = false;
  let pendingBreak = false;
  let pendingList = "";
  const source = preprocessExpectationHorizonLatexTask(text, includeSolutions);
  splitExpectationHorizonLatexSolutionSegments(source).forEach((segment) => {
    const italic = includeSolutions && !segment.solution;
    const leadingBreak = segment.blockSolution !== lastContentWasBlockSolution;
    let segmentHasContent = false;
    if (leadingBreak) pendingList = "";
    const startsParagraph = () => runs.length > 0
      && ((leadingBreak && !segmentHasContent) || Boolean(pendingList) || pendingBreak);
    const pieces = splitExpectationHorizonLatexMathPieces(segment.text);
    const preserveMathSpacing = pieces.some((piece) => piece.math);
    pieces.forEach((piece) => {
      const checkbox = piece.math ? piece.text.trim().match(EXPECTATION_HORIZON_LATEX_MATH_CHECKBOX) : null;
      if (piece.math && !checkbox) {
        const formula = String(piece.text || "").replace(EXPECTATION_HORIZON_LATEX_MARKER_PATTERN, " ").trim();
        if (!formula) {
          return;
        }
        appendExpectationHorizonLatexTaskRun(runs, formula, {
          italic: false,
          math: true,
          paragraphBreak: startsParagraph(),
          list: pendingList
        });
        pendingList = "";
        pendingBreak = false;
        segmentHasContent = true;
        return;
      }
      const cleaned = checkbox
        ? formatExpectationHorizonLatexCheckbox(checkbox[1], includeSolutions)
        : cleanExpectationHorizonLatexSegment(piece.text, { trim: !preserveMathSpacing, includeSolutions });
      if (!cleaned) {
        return;
      }
      cleaned.split("\n").forEach((line, lineIndex) => {
        const trimmedLine = line.trim();
        if (!trimmedLine) {
          return;
        }
        if (trimmedLine === EXPECTATION_HORIZON_LATEX_LINE_BREAK) {
          pendingBreak = true;
          return;
        }
        if (/^-\s*$/.test(trimmedLine)) {
          pendingList = "hyphenBullet";
          if (lineIndex > 0) {
            segmentHasContent = true;
          }
          return;
        }
        const bulletMatch = trimmedLine.match(/^-\s+(.+)$/);
        const textValue = bulletMatch
          ? (preserveMathSpacing ? line.replace(/^\s*-\s+/, "") : bulletMatch[1])
          : (preserveMathSpacing ? line : trimmedLine);
        const list = bulletMatch ? "hyphenBullet" : pendingList;
        appendExpectationHorizonLatexTaskRun(
          runs,
          textValue,
          {
            italic,
            paragraphBreak: startsParagraph(),
            preserveOuterSpaces: preserveMathSpacing,
            list
          }
        );
        pendingList = "";
        pendingBreak = false;
        segmentHasContent = true;
      });
    });
    if (segmentHasContent) {
      lastContentWasBlockSolution = segment.blockSolution;
    }
  });
  return { runs: trimExpectationHorizonLatexTaskRuns(runs) };
}
