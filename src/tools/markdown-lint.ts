import { z } from "zod";

const MarkdownLintSchema = z.object({
  markdown: z.string().describe("The markdown content to lint"),
});

interface LintIssue {
  line: number;
  rule: string;
  severity: "error" | "warning";
  message: string;
}

function lintMarkdown(input: { markdown: string }): string {
  const { markdown } = input;
  const lines = markdown.split("\n");
  const issues: LintIssue[] = [];
  let inCodeBlock = false;
  let lastHeadingLevel = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    if (line.trim().startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    // Check trailing spaces
    if (line.length > 0 && line !== line.trimEnd()) {
      const trailingCount = line.length - line.trimEnd().length;
      if (trailingCount !== 2) {
        issues.push({
          line: lineNum,
          rule: "no-trailing-spaces",
          severity: "warning",
          message: `Trailing spaces detected (${trailingCount} spaces). Use 2 spaces for a line break or remove them.`,
        });
      }
    }

    // Check heading hierarchy
    const headingMatch = line.match(/^(#{1,6})\s/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      if (lastHeadingLevel > 0 && level > lastHeadingLevel + 1) {
        issues.push({
          line: lineNum,
          rule: "heading-hierarchy",
          severity: "error",
          message: `Heading level skipped: jumped from h${lastHeadingLevel} to h${level}. Expected h${lastHeadingLevel + 1} or lower.`,
        });
      }
      lastHeadingLevel = level;

      // Check no space after #
      if (line.match(/^#{1,6}[^ #\n]/)) {
        issues.push({
          line: lineNum,
          rule: "heading-space",
          severity: "error",
          message: "Missing space after heading hash(es).",
        });
      }
    }

    // Check broken link syntax
    const brokenLinkPatterns = [
      { regex: /\[[^\]]*\]\([^)]*$/, msg: "Unclosed link parenthesis." },
      { regex: /\[[^\]]*$/, msg: "Unclosed link bracket (possible multi-line, verify manually)." },
      { regex: /\]\s+\(/, msg: "Space between link text and URL. Remove the space." },
    ];
    for (const pattern of brokenLinkPatterns) {
      if (pattern.regex.test(line)) {
        issues.push({
          line: lineNum,
          rule: "link-syntax",
          severity: "error",
          message: pattern.msg,
        });
      }
    }

    // Check missing alt text on images
    if (/!\[\]\(/.test(line)) {
      issues.push({
        line: lineNum,
        rule: "image-alt-text",
        severity: "warning",
        message: "Image is missing alt text. Add descriptive text between the brackets.",
      });
    }

    // Check inconsistent list markers
    const unorderedMatch = line.match(/^(\s*)([-*+])\s/);
    if (unorderedMatch) {
      const marker = unorderedMatch[2];
      // Look ahead for inconsistent markers at the same indent level
      const indent = unorderedMatch[1];
      for (let j = i + 1; j < lines.length; j++) {
        const nextLine = lines[j];
        const nextMatch = nextLine.match(/^(\s*)([-*+])\s/);
        if (nextMatch && nextMatch[1] === indent && nextMatch[2] !== marker) {
          issues.push({
            line: j + 1,
            rule: "consistent-list-markers",
            severity: "warning",
            message: `Inconsistent list marker '${nextMatch[2]}' — expected '${marker}' to match line ${lineNum}.`,
          });
          break;
        }
        if (nextLine.trim() === "") continue;
        if (!nextLine.startsWith(indent)) break;
      }
    }

    // Check multiple blank lines
    if (i > 0 && line.trim() === "" && lines[i - 1].trim() === "") {
      if (i > 1 && lines[i - 2].trim() === "") {
        issues.push({
          line: lineNum,
          rule: "no-multiple-blanks",
          severity: "warning",
          message: "Multiple consecutive blank lines. Use at most one blank line.",
        });
      }
    }
  }

  if (issues.length === 0) {
    return JSON.stringify({ passed: true, issueCount: 0, issues: [] }, null, 2);
  }

  // Deduplicate by line+rule
  const seen = new Set<string>();
  const deduped = issues.filter((issue) => {
    const key = `${issue.line}:${issue.rule}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return JSON.stringify(
    {
      passed: deduped.every((i) => i.severity !== "error"),
      issueCount: deduped.length,
      errorCount: deduped.filter((i) => i.severity === "error").length,
      warningCount: deduped.filter((i) => i.severity === "warning").length,
      issues: deduped,
    },
    null,
    2
  );
}

export { MarkdownLintSchema, lintMarkdown };
