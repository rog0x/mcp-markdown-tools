import { z } from "zod";

const TocGeneratorSchema = z.object({
  markdown: z.string().describe("The markdown content to generate a table of contents from"),
  minDepth: z.number().min(1).max(6).default(1).describe("Minimum heading depth to include (1-6)"),
  maxDepth: z.number().min(1).max(6).default(3).describe("Maximum heading depth to include (1-6)"),
  ordered: z.boolean().default(false).describe("Use ordered (numbered) list instead of unordered"),
});

type TocGeneratorInput = z.infer<typeof TocGeneratorSchema>;

interface HeadingEntry {
  level: number;
  text: string;
  slug: string;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

function extractHeadings(markdown: string): HeadingEntry[] {
  const headings: HeadingEntry[] = [];
  const lines = markdown.split("\n");
  let inCodeBlock = false;

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = line.match(/^(#{1,6})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      const rawText = match[2].replace(/\s*#+\s*$/, "").trim();
      headings.push({
        level,
        text: rawText,
        slug: slugify(rawText),
      });
    }
  }

  return headings;
}

function generateToc(input: TocGeneratorInput): string {
  const { markdown, minDepth, maxDepth, ordered } = input;

  if (minDepth > maxDepth) {
    return "Error: minDepth cannot be greater than maxDepth.";
  }

  const headings = extractHeadings(markdown).filter(
    (h) => h.level >= minDepth && h.level <= maxDepth
  );

  if (headings.length === 0) {
    return "No headings found in the provided markdown within the specified depth range.";
  }

  const baseLevel = Math.min(...headings.map((h) => h.level));
  const marker = ordered ? (idx: number) => `${idx + 1}.` : () => "-";
  const counters: number[] = new Array(7).fill(0);

  const lines: string[] = [];
  headings.forEach((heading) => {
    const indent = "  ".repeat(heading.level - baseLevel);
    counters[heading.level]++;
    for (let i = heading.level + 1; i <= 6; i++) counters[i] = 0;
    const bullet = marker(counters[heading.level] - 1);
    lines.push(`${indent}${bullet} [${heading.text}](#${heading.slug})`);
  });

  return lines.join("\n");
}

export { TocGeneratorSchema, generateToc };
