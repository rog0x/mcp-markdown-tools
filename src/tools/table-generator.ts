import { z } from "zod";

const TableGeneratorSchema = z.object({
  data: z.array(z.record(z.string(), z.unknown())).describe("Array of objects to render as a markdown table"),
  columns: z
    .array(z.string())
    .optional()
    .describe("Column keys to include, in order. If omitted, all keys from the first row are used."),
  headers: z
    .record(z.string(), z.string())
    .optional()
    .describe("Custom header labels keyed by column name. If omitted, column keys are used as headers."),
  alignment: z
    .record(z.string(), z.enum(["left", "center", "right"]))
    .optional()
    .describe("Alignment per column: 'left', 'center', or 'right'. Defaults to left."),
  defaultAlignment: z
    .enum(["left", "center", "right"])
    .default("left")
    .describe("Default alignment for columns not specified in the alignment map"),
});

type TableInput = z.infer<typeof TableGeneratorSchema>;

function generateTable(input: TableInput): string {
  const { data, alignment, defaultAlignment } = input;

  if (!data || data.length === 0) {
    return "No data provided. Supply an array of objects.";
  }

  // Determine columns
  const columns = input.columns ?? Object.keys(data[0]);
  if (columns.length === 0) {
    return "No columns could be determined from the data.";
  }

  // Determine headers
  const headers: Record<string, string> = input.headers ?? {};
  const headerRow = columns.map((col) => headers[col] ?? col);

  // Calculate column widths
  const colWidths: number[] = columns.map((col, idx) => {
    const headerWidth = headerRow[idx].length;
    const dataWidth = Math.max(...data.map((row) => String(row[col] ?? "").length), 0);
    return Math.max(headerWidth, dataWidth, 3);
  });

  // Build header line
  const headerLine =
    "| " + headerRow.map((h, i) => h.padEnd(colWidths[i])).join(" | ") + " |";

  // Build separator line with alignment
  const separatorLine =
    "| " +
    columns
      .map((col, i) => {
        const align = alignment?.[col] ?? defaultAlignment;
        const width = colWidths[i];
        if (align === "center") {
          return ":" + "-".repeat(width - 2) + ":";
        } else if (align === "right") {
          return "-".repeat(width - 1) + ":";
        } else {
          return "-".repeat(width);
        }
      })
      .join(" | ") +
    " |";

  // Build data rows
  const dataLines = data.map((row) => {
    return (
      "| " +
      columns
        .map((col, i) => {
          const val = String(row[col] ?? "");
          const align = alignment?.[col] ?? defaultAlignment;
          if (align === "right") {
            return val.padStart(colWidths[i]);
          } else if (align === "center") {
            const totalPad = colWidths[i] - val.length;
            const leftPad = Math.floor(totalPad / 2);
            const rightPad = totalPad - leftPad;
            return " ".repeat(leftPad) + val + " ".repeat(rightPad);
          } else {
            return val.padEnd(colWidths[i]);
          }
        })
        .join(" | ") +
      " |"
    );
  });

  return [headerLine, separatorLine, ...dataLines].join("\n");
}

export { TableGeneratorSchema, generateTable };
