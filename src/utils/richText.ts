/**
 * Utilities for handling WYSIWYG HTML content and backward-compatible legacy Markdown.
 */

export const isHtmlContent = (content: string): boolean => {
  if (!content) return false;
  const trimmed = content.trim();
  return /<\/?(p|h1|h2|h3|h4|ul|ol|li|strong|em|u|a|blockquote|hr|br|div|span)\b[^>]*>/i.test(trimmed);
};

export const stripHtmlTags = (html: string): string => {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Escapes HTML special characters in plain text segments before inline markdown conversion.
 */
const escapeHtml = (str: string): string =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * Converts inline Markdown (**bold**, *italic*, [label](url), preserving <u>...</u>) to HTML.
 */
const convertInlineMarkdown = (text: string): string => {
  // Temporarily preserve <u>...</u> tags if present
  const uPlaceholders: string[] = [];
  let processed = text.replace(/<u>([\s\S]*?)<\/u>/gi, (_m, inner) => {
    const idx = uPlaceholders.length;
    uPlaceholders.push(inner);
    return `%%U_OPEN_${idx}%%${inner}%%U_CLOSE_${idx}%%`;
  });

  processed = escapeHtml(processed);

  // Restore <u> tags
  processed = processed.replace(/%%U_OPEN_(\d+)%%([\s\S]*?)%%U_CLOSE_\1%%/g, (_m, _idx, inner) => {
    return `<u>${inner}</u>`;
  });

  // Links: [label](url)
  processed = processed.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Bold: **text**
  processed = processed.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');

  // Italic: *text*
  processed = processed.replace(/(?<!\*)\*([^*]+?)\*(?!\*)/g, '<em>$1</em>');

  return processed;
};

/**
 * Converts legacy Markdown article content into clean HTML so existing articles
 * open smoothly in the TipTap WYSIWYG editor and render properly.
 */
export const markdownToHtml = (content: string): string => {
  if (!content || !content.trim()) return '';
  if (isHtmlContent(content)) return content;

  const blocks = content.split(/\n\s*\n/);
  const htmlParts: string[] = [];

  for (const rawBlock of blocks) {
    const block = rawBlock.trim();
    if (!block) continue;

    if (block.startsWith('## ')) {
      htmlParts.push(`<h2>${convertInlineMarkdown(block.slice(3).trim())}</h2>`);
      continue;
    }

    if (block.startsWith('### ')) {
      htmlParts.push(`<h3>${convertInlineMarkdown(block.slice(4).trim())}</h3>`);
      continue;
    }

    if (block.startsWith('> ')) {
      const quoteLines = block
        .split('\n')
        .map((line) => convertInlineMarkdown(line.replace(/^>\s?/, '')))
        .join('<br />');
      htmlParts.push(`<blockquote><p>${quoteLines}</p></blockquote>`);
      continue;
    }

    if (/^---+$/.test(block)) {
      htmlParts.push('<hr />');
      continue;
    }

    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const isBulletList = lines.length > 0 && lines.every((l) => l.startsWith('- ') || l.startsWith('* '));
    if (isBulletList) {
      const items = lines
        .map((l) => `<li><p>${convertInlineMarkdown(l.slice(2).trim())}</p></li>`)
        .join('');
      htmlParts.push(`<ul>${items}</ul>`);
      continue;
    }

    const isOrderedList = lines.length > 0 && lines.every((l) => /^(\d+|[০-৯]+)\.\s+/.test(l));
    if (isOrderedList) {
      const items = lines
        .map((l) => `<li><p>${convertInlineMarkdown(l.replace(/^(\d+|[০-৯]+)\.\s+/, '').trim())}</p></li>`)
        .join('');
      htmlParts.push(`<ol>${items}</ol>`);
      continue;
    }

    const paragraphHtml = lines.map((l) => convertInlineMarkdown(l)).join('<br />');
    htmlParts.push(`<p>${paragraphHtml}</p>`);
  }

  return htmlParts.join('');
};

const MIXED_TABLE_STYLE = 'width:100%;border-collapse:collapse;font-size:14px;margin:12px 0;';
const MIXED_TABLE_HEADER_ROW_STYLE = 'background:#14532D;color:#fff;';
const MIXED_TABLE_TH_STYLE = 'border:1px solid #d6d3d1;padding:8px;text-align:left;';
const MIXED_TABLE_TD_STYLE = 'border:1px solid #d6d3d1;padding:8px;';

/**
 * Inline Markdown conversion for mixed content: converts **bold**, *italic*
 * and [label](url) while preserving HTML that is already there (real <a>
 * links, <strong>, <u>, <br> ...) and existing entities (&gt; &amp; ...),
 * which convertInlineMarkdown would otherwise escape. Also repairs the
 * mangled pattern TipTap paste produces for markdown links:
 *   [label](<a ... href="url">url</a>)  ->  <a href="url">label</a>
 */
const convertInlineMixed = (text: string): string => {
  const tags: string[] = [];
  const entities: string[] = [];

  let protectedText = text.replace(
    /\[([^\]]+)\]\(<a\b[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>\)/gi,
    (_m, label: string, url: string) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`,
  );

  protectedText = protectedText.replace(/<\/?[a-zA-Z][^>]*>/g, (m) => {
    const idx = tags.length;
    tags.push(m);
    return `%%MIXED_TAG_${idx}%%`;
  });

  protectedText = protectedText.replace(/&[a-zA-Z#][a-zA-Z0-9]*;/g, (m) => {
    const idx = entities.length;
    entities.push(m);
    return `%%MIXED_ENT_${idx}%%`;
  });

  let out = convertInlineMarkdown(protectedText);

  out = out.replace(/%%MIXED_TAG_(\d+)%%/g, (_m, i: string) => tags[Number(i)] ?? '');
  out = out.replace(/%%MIXED_ENT_(\d+)%%/g, (_m, i: string) => entities[Number(i)] ?? '');
  return out;
};

/**
 * Fixes mixed TipTap / admin-form output into clean article HTML.
 *
 * The admin form's WYSIWYG wraps each pasted line in <p>...</p> but leaves
 * Markdown markers literal, so stored bodies look like:
 *   <p>intro...</p><p>## heading</p><p>| a | b |</p><p>&gt; quote</p>
 * with real <a> links inside some paragraphs. Plain markdownToHtml cannot
 * handle that (isHtmlContent bails out on any tag), so this flattens the
 * <p> wrappers first and converts block by block: ## / ### -> <h3>,
 * pipe rows -> <table> (same green-header style as the publish-fix SQL),
 * &gt; / > lines -> <blockquote>, - / 1. lines -> lists, the rest -> <p>.
 * Returns the input unchanged when there is nothing to fix, so running the
 * auto-fix twice is a no-op. Plain-Markdown bodies work too.
 */
export const fixMixedTipTapContent = (content: string): string => {
  if (!content || !content.trim()) return '';

  const hasFixableMarker =
    /<p>\s*#{2,3}\s/.test(content) ||
    /<p>\s*\|/.test(content) ||
    /<p>\s*&gt;\s/.test(content) ||
    /<p>\s*[-*]\s/.test(content) ||
    /(^|\n)\s*#{2,3}\s/.test(content) ||
    /(^|\n)\s*\|[^|\n]*\|/.test(content) ||
    /(^|\n)\s*>\s/.test(content) ||
    /(^|\n)\s*[-*]\s/.test(content) ||
    content.includes('**');
  if (!hasFixableMarker) return content;

  // One <p> block per line: drop the wrappers, keep everything inside them.
  const lines = content
    .replace(/<\/p>/gi, '\n')
    .replace(/<p>/gi, '')
    .split('\n');

  const blocks: string[] = [];
  let tableLines: string[] = [];
  let quoteLines: string[] = [];
  let listItems: string[] = [];
  let listOrdered = false;

  const parsePipeRow = (row: string): string[] => {
    const cells = row.split('|').map((c) => c.trim());
    if (cells.length > 0 && cells[0] === '') cells.shift();
    if (cells.length > 0 && cells[cells.length - 1] === '') cells.pop();
    return cells;
  };

  const flushTable = () => {
    if (tableLines.length === 0) return;
    const raw = tableLines;
    tableLines = [];
    const dataLines = raw.filter(
      (row) => !parsePipeRow(row).every((c) => /^:?-+:?$/.test(c)),
    );
    if (dataLines.length === 0) {
      for (const row of raw) blocks.push(`<p>${convertInlineMixed(row)}</p>`);
      return;
    }
    if (dataLines.length === 1) {
      blocks.push(`<p>${convertInlineMixed(dataLines[0])}</p>`);
      return;
    }
    const rows = dataLines.map(parsePipeRow);
    const [header, ...body] = rows;
    const th = header
      .map((c) => `<th style="${MIXED_TABLE_TH_STYLE}">${convertInlineMixed(c)}</th>`)
      .join('');
    const trs = body
      .map(
        (cells) =>
          `<tr>${cells
            .map((c) => `<td style="${MIXED_TABLE_TD_STYLE}">${convertInlineMixed(c)}</td>`)
            .join('')}</tr>`,
      )
      .join('');
    blocks.push(
      `<table style="${MIXED_TABLE_STYLE}"><tr style="${MIXED_TABLE_HEADER_ROW_STYLE}">${th}</tr>${trs}</table>`,
    );
  };

  const flushQuote = () => {
    if (quoteLines.length === 0) return;
    const inner = quoteLines.map((l) => convertInlineMixed(l)).join('<br />');
    quoteLines = [];
    blocks.push(`<blockquote><p>${inner}</p></blockquote>`);
  };

  const flushList = () => {
    if (listItems.length === 0) return;
    const tag = listOrdered ? 'ol' : 'ul';
    const items = listItems
      .map((item) => `<li><p>${convertInlineMixed(item)}</p></li>`)
      .join('');
    listItems = [];
    blocks.push(`<${tag}>${items}</${tag}>`);
  };

  const flushAll = () => {
    flushTable();
    flushQuote();
    flushList();
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushAll();
      continue;
    }

    if (line.startsWith('### ')) {
      flushAll();
      blocks.push(`<h3>${convertInlineMixed(line.slice(4).trim())}</h3>`);
      continue;
    }
    if (line.startsWith('## ')) {
      flushAll();
      blocks.push(`<h3>${convertInlineMixed(line.slice(3).trim())}</h3>`);
      continue;
    }

    if (line.startsWith('&gt; ') || line.startsWith('> ')) {
      const text = line.startsWith('&gt; ') ? line.slice(5).trim() : line.slice(2).trim();
      quoteLines.push(text);
      continue;
    }

    if (/^\|.*\|/.test(line)) {
      tableLines.push(line);
      continue;
    }

    if (line === '---' || line === '***') {
      flushAll();
      blocks.push('<hr />');
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (listItems.length > 0 && listOrdered) flushList();
      listOrdered = false;
      listItems.push(line.slice(2).trim());
      continue;
    }
    const orderedMatch = line.match(/^(\d+|[০-৯]+)\.\s+(.*)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listOrdered) flushList();
      listOrdered = true;
      listItems.push(orderedMatch[2].trim());
      continue;
    }

    // An already-converted block mixed in (h3, table, ...) passes through.
    if (/^<(h[1-6]|table|ul|ol|blockquote|hr|div|pre)\b/i.test(line)) {
      flushAll();
      blocks.push(line);
      continue;
    }

    flushAll();
    blocks.push(`<p>${convertInlineMixed(line)}</p>`);
  }
  flushAll();

  return blocks.join('');
};

export const ensureHtmlContent = (content: string): string => {
  if (!content || !content.trim()) return '';
  return isHtmlContent(content) ? content : markdownToHtml(content);
};

/**
 * Basic client-side HTML sanitization before rendering article HTML in public views.
 */
export const sanitizeHtmlForRender = (html: string): string => {
  if (!html) return '';
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/href\s*=\s*(["'])\s*javascript:[^"']*\1/gi, 'href="#"');
};
