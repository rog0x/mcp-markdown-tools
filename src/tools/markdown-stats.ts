import { z } from "zod";

const MarkdownStatsSchema = z.object({
  markdown: z.string().describe("The markdown content to analyze"),
  wordsPerMinute: z.number().min(100).max(400).default(200).describe("Reading speed for estimated reading time (100-400 WPM)"),
});

interface MarkdownStatistics {
  wordCount: number;
  characterCount: number;
  lineCount: number;
  readingTimeMinutes: number;
  readingTimeFormatted: string;
  headingCount: number;
  headingsByLevel: Record<string, number>;
  linkCount: number;
  imageCount: number;
  codeBlockCount: number;
  inlineCodeCount: number;
  languageDistribution: Record<string, number>;
  listItemCount: number;
  blockquoteLineCount: number;
  horizontalRuleCount: number;
  paragraphCount: number;
}

function computeStats(input: { markdown: string; wordsPerMinute: number }): string {
  const { markdown, wordsPerMinute } = input;
  const lines = markdown.split("\n");

  let inCodeBlock = false;
  let currentLang = "";
  let wordCount = 0;
  let headingCount = 0;
  const headingsByLevel: Record<string, number> = {};
  let linkCount = 0;
  let imageCount = 0;
  let codeBlockCount = 0;
  let inlineCodeCount = 0;
  const languageDistribution: Record<string, number> = {};
  let listItemCount = 0;
  let blockquoteLineCount = 0;
  let horizontalRuleCount = 0;
  let paragraphCount = 0;
  let prevLineBlank = true;

  for (const line of lines) {
    const trimmed = line.trim();

    // Code block boundaries
    if (trimmed.startsWith("```")) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeBlockCount++;
        currentLang = trimmed.slice(3).trim().split(/\s/)[0] || "unspecified";
        languageDistribution[currentLang] = (languageDistribution[currentLang] || 0) + 1;
      } else {
        inCodeBlock = false;
        currentLang = "";
      }
      prevLineBlank = false;
      continue;
    }

    if (inCodeBlock) {
      prevLineBlank = false;
      continue;
    }

    // Blank line
    if (trimmed === "") {
      prevLineBlank = true;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,6})\s+/);
    if (headingMatch) {
      headingCount++;
      const level = `h${headingMatch[1].length}`;
      headingsByLevel[level] = (headingsByLevel[level] || 0) + 1;
      prevLineBlank = false;
      // Count words in heading too
      const headingText = trimmed.replace(/^#{1,6}\s+/, "");
      wordCount += headingText.split(/\s+/).filter(Boolean).length;
      continue;
    }

    // Horizontal rules
    if (/^[-*_]{3,}\s*$/.test(trimmed)) {
      horizontalRuleCount++;
      prevLineBlank = true;
      continue;
    }

    // Block quotes
    if (trimmed.startsWith(">")) {
      blockquoteLineCount++;
      const quoteText = trimmed.replace(/^>\s*/, "");
      wordCount += quoteText.split(/\s+/).filter(Boolean).length;
      prevLineBlank = false;
      continue;
    }

    // List items
    if (/^[-*+]\s/.test(trimmed) || /^\d+\.\s/.test(trimmed)) {
      listItemCount++;
    }

    // Paragraph detection: non-blank line after a blank line that is not a heading/rule/etc
    if (prevLineBlank && !headingMatch && !/^[-*+]\s/.test(trimmed) && !/^\d+\.\s/.test(trimmed)) {
      paragraphCount++;
    }

    // Count images (before links since image syntax includes link syntax)
    const imageMatches = trimmed.match(/!\[[^\]]*\]\([^)]*\)/g);
    if (imageMatches) {
      imageCount += imageMatches.length;
    }

    // Count links (exclude images)
    const lineWithoutImages = trimmed.replace(/!\[[^\]]*\]\([^)]*\)/g, "");
    const linkMatches = lineWithoutImages.match(/\[[^\]]*\]\([^)]*\)/g);
    if (linkMatches) {
      linkCount += linkMatches.length;
    }

    // Count inline code (not inside code blocks)
    const inlineMatches = trimmed.match(/`[^`]+`/g);
    if (inlineMatches) {
      inlineCodeCount += inlineMatches.length;
    }

    // Word count — strip markdown syntax for cleaner count
    const cleaned = trimmed
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/[*_~`#>|]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length > 0) {
      wordCount += cleaned.split(/\s+/).filter(Boolean).length;
    }

    prevLineBlank = false;
  }

  const readingTimeMinutes = Math.max(1, Math.round(wordCount / wordsPerMinute));
  const readingTimeFormatted =
    readingTimeMinutes < 60
      ? `${readingTimeMinutes} min`
      : `${Math.floor(readingTimeMinutes / 60)}h ${readingTimeMinutes % 60}m`;

  const stats: MarkdownStatistics = {
    wordCount,
    characterCount: markdown.length,
    lineCount: lines.length,
    readingTimeMinutes,
    readingTimeFormatted,
    headingCount,
    headingsByLevel,
    linkCount,
    imageCount,
    codeBlockCount,
    inlineCodeCount,
    languageDistribution,
    listItemCount,
    blockquoteLineCount,
    horizontalRuleCount,
    paragraphCount,
  };

  return JSON.stringify(stats, null, 2);
}

export { MarkdownStatsSchema, computeStats };
