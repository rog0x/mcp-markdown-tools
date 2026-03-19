#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { TocGeneratorSchema, generateToc } from "./tools/toc-generator.js";
import { MarkdownLintSchema, lintMarkdown } from "./tools/markdown-lint.js";
import { MarkdownFormatterSchema, formatMarkdown } from "./tools/markdown-formatter.js";
import { MarkdownStatsSchema, computeStats } from "./tools/markdown-stats.js";
import { TableGeneratorSchema, generateTable } from "./tools/table-generator.js";

const server = new McpServer({
  name: "mcp-markdown-tools",
  version: "1.0.0",
});

// Tool 1: Table of Contents Generator
server.tool(
  "generate_toc",
  "Generate a table of contents from markdown headings with configurable depth and ordered/unordered style",
  TocGeneratorSchema.shape,
  async (args) => {
    const parsed = TocGeneratorSchema.parse(args);
    const result = generateToc(parsed);
    return { content: [{ type: "text" as const, text: result }] };
  }
);

// Tool 2: Markdown Linter
server.tool(
  "lint_markdown",
  "Check markdown for common issues: broken link syntax, heading hierarchy, trailing spaces, missing alt text, inconsistent list markers",
  MarkdownLintSchema.shape,
  async (args) => {
    const parsed = MarkdownLintSchema.parse(args);
    const result = lintMarkdown(parsed);
    return { content: [{ type: "text" as const, text: result }] };
  }
);

// Tool 3: Markdown Formatter
server.tool(
  "format_markdown",
  "Format and prettify markdown: normalize headings, fix spacing, align tables, wrap long lines",
  MarkdownFormatterSchema.shape,
  async (args) => {
    const parsed = MarkdownFormatterSchema.parse(args);
    const result = formatMarkdown(parsed);
    return { content: [{ type: "text" as const, text: result }] };
  }
);

// Tool 4: Markdown Statistics
server.tool(
  "markdown_stats",
  "Compute markdown statistics: word count, reading time, heading count, link count, image count, code block count, language distribution",
  MarkdownStatsSchema.shape,
  async (args) => {
    const parsed = MarkdownStatsSchema.parse(args);
    const result = computeStats(parsed);
    return { content: [{ type: "text" as const, text: result }] };
  }
);

// Tool 5: Table Generator
server.tool(
  "generate_table",
  "Generate a formatted markdown table from JSON data with column selection, custom headers, and alignment options",
  TableGeneratorSchema.shape,
  async (args) => {
    const parsed = TableGeneratorSchema.parse(args);
    const result = generateTable(parsed);
    return { content: [{ type: "text" as const, text: result }] };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("mcp-markdown-tools server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
