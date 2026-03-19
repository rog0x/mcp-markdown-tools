import { z } from "zod";

const MarkdownFormatterSchema = z.object({
  markdown: z.string().describe("The markdown content to format"),
  lineWidth: z.number().min(40).max(200).default(80).describe("Maximum line width for wrapping (40-200)"),
  normalizeHeadings: z.boolean().default(true).describe("Normalize heading style to ATX (# style)"),
  fixSpacing: z.boolean().default(true).describe("Fix blank line spacing around headings and blocks"),
  alignTables: z.boolean().default(true).describe("Align table columns with consistent padding"),
  wrapLines: z.boolean().default(true).describe("Wrap long lines at word boundaries"),
});

type FormatterInput = z.infer<typeof MarkdownFormatterSchema>;

function alignTable(tableLines: string[]): string[] {
  const rows = tableLines.map((line) =>
    line
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim())
  );

  if (rows.length < 2) return tableLines;

  const colCount = Math.max(...rows.map((r) => r.length));
  const colWidths: number[] = new Array(colCount).fill(0);

  for (const row of rows) {
    for (let c = 0; c < row.length; c++) {
      const cell = row[c] || "";
      // Skip separator row for width calculation
      if (/^[-:]+$/.test(cell)) continue;
      colWidths[c] = Math.max(colWidths[c], cell.length);
    }
  }

  // Ensure minimum column width of 3
  for (let c = 0; c < colWidths.length; c++) {
    colWidths[c] = Math.max(colWidths[c], 3);
  }

  return rows.map((row, rowIdx) => {
    const cells = [];
    for (let c = 0; c < colCount; c++) {
      const cell = row[c] || "";
      if (rowIdx === 1 && /^[-:]+$/.test(cell)) {
        // Separator row — preserve alignment markers
        const leftAlign = cell.startsWith(":");
        const rightAlign = cell.endsWith(":");
        const dashes = "-".repeat(colWidths[c]);
        if (leftAlign && rightAlign) {
          cells.push(":" + "-".repeat(colWidths[c] - 2) + ":");
        } else if (rightAlign) {
          cells.push("-".repeat(colWidths[c] - 1) + ":");
        } else if (leftAlign) {
          cells.push(":" + "-".repeat(colWidths[c] - 1));
        } else {
          cells.push(dashes);
        }
      } else {
        cells.push(cell.padEnd(colWidths[c]));
      }
    }
    return "| " + cells.join(" | ") + " |";
  });
}

function wrapLine(line: string, maxWidth: number): string[] {
  if (line.length <= maxWidth) return [line];

  // Do not wrap lines that are special markdown constructs
  if (
    line.startsWith("#") ||
    line.startsWith("|") ||
    line.startsWith("```") ||
    line.startsWith(">") ||
    line.startsWith("- ") ||
    line.startsWith("* ") ||
    line.startsWith("+ ") ||
    /^\s*\d+\.\s/.test(line) ||
    line.startsWith("![") ||
    line.trim().startsWith("[")
  ) {
    return [line];
  }

  const words = line.split(/\s+/);
  const wrapped: string[] = [];
  let current = "";

  for (const word of words) {
    if (current.length === 0) {
      current = word;
    } else if (current.length + 1 + word.length <= maxWidth) {
      current += " " + word;
    } else {
      wrapped.push(current);
      current = word;
    }
  }
  if (current.length > 0) wrapped.push(current);

  return wrapped;
}

function formatMarkdown(input: FormatterInput): string {
  const { markdown, lineWidth, normalizeHeadings, fixSpacing, alignTables, wrapLines: doWrap } = input;
  let lines = markdown.split("\n");
  const result: string[] = [];
  let inCodeBlock = false;
  let tableBuffer: string[] = [];

  function flushTable() {
    if (tableBuffer.length > 0) {
      if (alignTables) {
        result.push(...alignTable(tableBuffer));
      } else {
        result.push(...tableBuffer);
      }
      tableBuffer = [];
    }
  }

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Track code blocks — never modify inside them
    if (line.trim().startsWith("```")) {
      flushTable();
      inCodeBlock = !inCodeBlock;
      result.push(line);
      continue;
    }

    if (inCodeBlock) {
      result.push(line);
      continue;
    }

    // Collect table rows
    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      tableBuffer.push(line);
      continue;
    } else {
      flushTable();
    }

    // Normalize headings: convert setext to ATX
    if (normalizeHeadings && i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      if (/^=+\s*$/.test(nextLine)) {
        line = "# " + line.trim();
        lines[i + 1] = ""; // will be skipped as blank
      } else if (/^-+\s*$/.test(nextLine) && line.trim().length > 0 && !/^\s*[-*+]\s/.test(line)) {
        line = "## " + line.trim();
        lines[i + 1] = "";
      }
    }

    // Normalize ATX headings: ensure single space after hashes, remove trailing hashes
    if (normalizeHeadings) {
      const headingMatch = line.match(/^(#{1,6})\s*(.*?)\s*#*\s*$/);
      if (headingMatch) {
        line = headingMatch[1] + " " + headingMatch[2].trim();
      }
    }

    // Remove trailing whitespace (preserve intentional line break with 2 spaces)
    const trimmed = line.trimEnd();
    if (line.length - trimmed.length > 0 && line.length - trimmed.length !== 2) {
      line = trimmed;
    }

    // Fix spacing: ensure blank line before headings
    if (fixSpacing && /^#{1,6}\s/.test(line) && result.length > 0) {
      const lastLine = result[result.length - 1];
      if (lastLine.trim() !== "") {
        result.push("");
      }
    }

    // Wrap long lines
    if (doWrap) {
      const wrapped = wrapLine(line, lineWidth);
      result.push(...wrapped);
    } else {
      result.push(line);
    }

    // Fix spacing: ensure blank line after headings
    if (fixSpacing && /^#{1,6}\s/.test(line)) {
      const nextIdx = i + 1;
      if (nextIdx < lines.length && lines[nextIdx].trim() !== "") {
        result.push("");
      }
    }
  }

  flushTable();

  // Clean up excessive blank lines (max 2 consecutive)
  const cleaned: string[] = [];
  let blankCount = 0;
  for (const line of result) {
    if (line.trim() === "") {
      blankCount++;
      if (blankCount <= 2) cleaned.push(line);
    } else {
      blankCount = 0;
      cleaned.push(line);
    }
  }

  // Remove trailing blank lines, ensure final newline
  while (cleaned.length > 0 && cleaned[cleaned.length - 1].trim() === "") {
    cleaned.pop();
  }
  cleaned.push("");

  return cleaned.join("\n");
}

export { MarkdownFormatterSchema, formatMarkdown };
