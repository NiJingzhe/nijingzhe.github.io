import katex from 'katex';
import {
  Lexer,
  Marked,
  Parser,
  Renderer,
  TextRenderer,
  type Tokens,
} from 'marked';
import type { BlogPost, BlogPostMeta, TocItem } from '../types/blog';

type RawModuleMap = Record<string, string>;

const VALID_CATEGORIES = new Set<BlogPostMeta['category']>([
  'SYSTEMS',
  'AGENTS',
  'CRAFT',
  'NOTES',
]);

const SAFE_HREF_RE = /^(?:https?:\/\/|mailto:|\/|#|\.{1,2}\/)/i;
const DISPLAY_MATH_RE = /(?<!\\)\$\$([\s\S]+?)(?<!\\)\$\$/g;
const INLINE_MATH_RE = /(?<!\\)\$([^\s$](?:[^$\n]*?[^\s$])?)\$(?!\d)/g;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function unquoteYamlScalar(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if (first === '"' && last === '"') {
      return trimmed
        .slice(1, -1)
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\')
        .replace(/\\n/g, '\n');
    }
    if (first === "'" && last === "'") {
      return trimmed.slice(1, -1).replace(/''/g, "'");
    }
  }
  return trimmed;
}

function splitInlineArray(raw: string): string[] {
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];

  const items: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < inner.length) {
        current += ch + inner[i + 1];
        i += 1;
        continue;
      }
      if (ch === quote) {
        quote = null;
      }
      current += ch;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ',') {
      const cleaned = unquoteYamlScalar(current);
      if (cleaned) items.push(cleaned);
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = unquoteYamlScalar(current);
  if (tail) items.push(tail);
  return items;
}

function parseFrontmatterBlock(yamlText: string): Record<string, string | string[]> {
  const data: Record<string, string | string[]> = {};
  const lines = yamlText.split(/\r?\n/);
  let currentListKey: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    if (currentListKey && /^\s*-\s+/.test(line)) {
      const itemText = unquoteYamlScalar(line.replace(/^\s*-\s+/, ''));
      const existing = data[currentListKey];
      if (Array.isArray(existing) && itemText) {
        existing.push(itemText);
      }
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      currentListKey = null;
      continue;
    }

    const key = line.slice(0, colonIdx).trim();
    const rawValue = line.slice(colonIdx + 1).trim();
    if (!key) {
      currentListKey = null;
      continue;
    }

    if (!rawValue) {
      data[key] = [];
      currentListKey = key;
      continue;
    }

    currentListKey = null;
    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      data[key] = splitInlineArray(rawValue);
    } else {
      data[key] = unquoteYamlScalar(rawValue);
    }
  }

  return data;
}

function splitFrontmatter(raw: string): {
  frontmatter: Record<string, string | string[]>;
  body: string;
} {
  const normalized = raw.replace(/^\uFEFF/, '');
  const match = normalized.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (match) {
    return {
      frontmatter: parseFrontmatterBlock(match[1]),
      body: normalized.slice(match[0].length),
    };
  }

  const emptyMatch = normalized.match(/^---\r?\n---(?:\r?\n|$)/);
  if (emptyMatch) {
    return {
      frontmatter: {},
      body: normalized.slice(emptyMatch[0].length),
    };
  }

  return { frontmatter: {}, body: normalized };
}

function asString(value: string | string[] | undefined, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.join(', ');
  return fallback;
}

function asOptionalString(value: string | string[] | undefined): string | undefined {
  const str = asString(value).trim();
  return str ? str : undefined;
}

function asStringArray(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeCategory(raw: string): BlogPostMeta['category'] {
  const upper = raw.trim().toUpperCase() as BlogPostMeta['category'];
  return VALID_CATEGORIES.has(upper) ? upper : 'NOTES';
}

function computeSizeKb(raw: string): string {
  const bytes = new TextEncoder().encode(raw).length;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function estimateReadTime(content: string): string {
  const cjkChars = (content.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) ?? []).length;
  const latinWords = content
    .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(cjkChars / 320 + latinWords / 200));
  return `${minutes} min`;
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

interface HeadingSlugger {
  next(plainText: string): string;
}

function createHeadingSlugger(): HeadingSlugger {
  const seen = new Set<string>();
  let fallbackIndex = 0;

  return {
    next(plainText: string): string {
      fallbackIndex += 1;
      const base = slugifyHeading(plainText) || `heading-${fallbackIndex}`;
      if (!seen.has(base)) {
        seen.add(base);
        return base;
      }

      let suffix = 2;
      while (seen.has(`${base}-${suffix}`)) {
        suffix += 1;
      }
      const unique = `${base}-${suffix}`;
      seen.add(unique);
      return unique;
    },
  };
}

function makeUniqueNonce(source: string): string {
  let nonce = 'ZXTOK';
  while (source.includes(nonce)) {
    nonce += 'Q';
  }
  return nonce;
}

function protectFencedCodeBlocks(
  input: string,
  nonce: string,
  codeTokens: string[],
): string {
  const lines = input.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const openMatch = line.match(/^[ ]{0,3}(`{3,}|~{3,})(.*)$/);
    if (openMatch) {
      const fence = openMatch[1];
      const fenceChar = fence[0];
      const fenceLen = fence.length;
      const info = openMatch[2];
      // CommonMark: backtick fence info string cannot contain backticks.
      if (fenceChar === '`' && info.includes('`')) {
        out.push(line);
        i += 1;
        continue;
      }

      const blockLines: string[] = [line];
      i += 1;
      const closeRe = new RegExp(`^[ ]{0,3}${fenceChar}{${fenceLen},}[ \\t]*$`);
      while (i < lines.length) {
        blockLines.push(lines[i]);
        if (closeRe.test(lines[i])) {
          i += 1;
          break;
        }
        i += 1;
      }

      const token = `${nonce}CODE${codeTokens.length}END`;
      codeTokens.push(blockLines.join('\n'));
      out.push(token);
      continue;
    }

    out.push(line);
    i += 1;
  }

  return out.join('\n');
}

function protectInlineCode(
  input: string,
  nonce: string,
  codeTokens: string[],
): string {
  let out = '';
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (ch === '\\' && i + 1 < input.length && input[i + 1] === '`') {
      out += '\\`';
      i += 2;
      continue;
    }

    if (ch === '`') {
      let tickCount = 0;
      while (i + tickCount < input.length && input[i + tickCount] === '`') {
        tickCount += 1;
      }

      // Scan forward for a matching run of tickCount backticks within the same paragraph.
      let searchIdx = i + tickCount;
      let closeIdx = -1;
      while (searchIdx < input.length) {
        if (
          input[searchIdx] === '\n' &&
          searchIdx + 1 < input.length &&
          input[searchIdx + 1] === '\n'
        ) {
          break;
        }
        if (input[searchIdx] === '`') {
          let runLen = 0;
          while (
            searchIdx + runLen < input.length &&
            input[searchIdx + runLen] === '`'
          ) {
            runLen += 1;
          }
          if (runLen === tickCount) {
            closeIdx = searchIdx;
            break;
          }
          searchIdx += runLen;
          continue;
        }
        searchIdx += 1;
      }

      if (closeIdx !== -1 && closeIdx > i + tickCount) {
        const end = closeIdx + tickCount;
        const token = `${nonce}CODE${codeTokens.length}END`;
        codeTokens.push(input.slice(i, end));
        out += token;
        i = end;
        continue;
      }

      out += input.slice(i, i + tickCount);
      i += tickCount;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

function stripInlineMathWrappers(text: string): string {
  return text.replace(INLINE_MATH_RE, (_match, tex: string) => tex.trim());
}

interface MathEntry {
  html: string;
  rawTex: string;
  displayMode: boolean;
}

function createMarkdownRenderer(
  slugger: HeadingSlugger,
  nonce: string,
  mathTokens: MathEntry[],
): Renderer {
  const renderer = new Renderer();
  const mathTokenRe = new RegExp(`${escapeRegExp(nonce)}MATH(\\d+)END`, 'g');

  renderer.heading = function heading({ tokens, depth }: Tokens.Heading): string {
    const inlineHtml = this.parser.parseInline(tokens);
    const plainTextRaw = this.parser
      .parseInline(tokens, this.parser.textRenderer)
      .trim();
    const plainForSlug = plainTextRaw
      .replace(mathTokenRe, (_m, idxStr: string) => {
        const entry = mathTokens[Number(idxStr)];
        return entry ? entry.rawTex.trim() : '';
      })
      .trim();
    const id =
      depth === 2 || depth === 3
        ? slugger.next(plainForSlug)
        : slugifyHeading(plainForSlug);
    const idAttr = id ? ` id="${escapeHtml(id)}"` : '';
    return `<h${depth}${idAttr}>${inlineHtml}</h${depth}>\n`;
  };

  renderer.link = function link({ href, title, tokens }: Tokens.Link): string {
    const label = this.parser.parseInline(tokens);
    const trimmedHref = href.trim();
    if (!trimmedHref || !SAFE_HREF_RE.test(trimmedHref)) {
      return label;
    }

    const isExternal = /^https?:\/\//i.test(trimmedHref);
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    const externalAttrs = isExternal
      ? ' target="_blank" rel="noopener noreferrer"'
      : '';
    return `<a href="${escapeHtml(trimmedHref)}"${titleAttr}${externalAttrs}>${label}</a>`;
  };

  renderer.code = function code({ text, lang, escaped }: Tokens.Code): string {
    const language = (lang ?? '').trim().split(/\s+/)[0] ?? '';
    const codeContent = escaped ? text : escapeHtml(text);
    const langClass = language ? ` class="language-${escapeHtml(language)}"` : '';
    const langData = language ? ` data-lang="${escapeHtml(language)}"` : '';
    return `<pre class="code-block"${langData}><code${langClass}>${codeContent}\n</code></pre>\n`;
  };

  return renderer;
}

export function extractToc(md: string): TocItem[] {
  const normalized = md.replace(/\r\n?/g, '\n');
  const tokens = Lexer.lex(normalized, { gfm: true, breaks: false });
  const parser = new Parser({ gfm: true, breaks: false });
  const textRenderer = new TextRenderer();
  const slugger = createHeadingSlugger();
  const items: TocItem[] = [];

  for (const token of tokens) {
    if (token.type === 'heading' && (token.depth === 2 || token.depth === 3)) {
      const rawText = parser.parseInline(token.tokens ?? [], textRenderer).trim();
      const text = stripInlineMathWrappers(rawText);
      const id = slugger.next(text);
      items.push({
        id,
        text,
        level: token.depth,
      });
    }
  }

  return items;
}

export function getAllPosts(): BlogPost[] {
  const modules = import.meta.glob('../content/posts/*.md', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as RawModuleMap;

  const posts: BlogPost[] = Object.entries(modules).map(([path, raw]) => {
    const filename = path.split('/').pop() ?? path;
    const { frontmatter, body } = splitFrontmatter(raw);
    const fallbackSlug = filename
      .replace(/^\d{4}-\d{2}-\d{2}_/, '')
      .replace(/\.md$/i, '');
    const slug = asString(frontmatter.slug, fallbackSlug);
    const dateFromFile = filename.match(/^(\d{4}-\d{2}-\d{2})_/)?.[1] ?? '';
    const date = asString(frontmatter.date, dateFromFile);
    const title = asString(frontmatter.title, slug);

    return {
      slug,
      filename,
      title,
      titleEn: asOptionalString(frontmatter.titleEn),
      date,
      category: normalizeCategory(asString(frontmatter.category, 'NOTES')),
      tags: asStringArray(frontmatter.tags),
      cover: asString(frontmatter.cover, `/covers/${slug}.png`),
      coverAlt: asString(frontmatter.coverAlt, title),
      summary: asString(frontmatter.summary),
      summaryEn: asOptionalString(frontmatter.summaryEn),
      readTime: asString(frontmatter.readTime) || estimateReadTime(body),
      sizeKb: asString(frontmatter.sizeKb) || computeSizeKb(raw),
      content: body.trim(),
    };
  });

  posts.sort((a, b) => {
    const dateOrder = b.date.localeCompare(a.date);
    if (dateOrder !== 0) return dateOrder;
    return b.filename.localeCompare(a.filename);
  });

  return posts;
}

export function renderMarkdown(md: string): string {
  const normalized = md.replace(/\r\n?/g, '\n');
  const nonce = makeUniqueNonce(normalized);
  const codeTokens: string[] = [];
  const widgetTokens: string[] = [];
  const mathTokens: MathEntry[] = [];

  // Step 1: Protect fenced code blocks and inline code spans.
  let stage = protectFencedCodeBlocks(normalized, nonce, codeTokens);
  stage = protectInlineCode(stage, nonce, codeTokens);

  // Step 2: Extract standalone widget slot markers on their own lines.
  stage = stage.replace(
    /(^|\n)[ \t]*<!--\s*WIDGET:([a-z0-9-]+)\s*-->[ \t]*(?=\n|$)/g,
    (_match, leading: string, widgetName: string) => {
      const token = `${nonce}WIDGET${widgetTokens.length}END`;
      widgetTokens.push(widgetName);
      return `${leading}\n${token}\n`;
    },
  );

  // Step 3: Extract display math first, then inline math.
  stage = stage.replace(DISPLAY_MATH_RE, (_match, tex: string) => {
    const rawTex = tex.trim();
    const html = katex.renderToString(rawTex, {
      displayMode: true,
      throwOnError: false,
      strict: false,
    });
    const token = `${nonce}MATH${mathTokens.length}END`;
    mathTokens.push({ html, rawTex, displayMode: true });
    return token;
  });

  stage = stage.replace(INLINE_MATH_RE, (_match, tex: string) => {
    const rawTex = tex.trim();
    const html = katex.renderToString(rawTex, {
      displayMode: false,
      throwOnError: false,
      strict: false,
    });
    const token = `${nonce}MATH${mathTokens.length}END`;
    mathTokens.push({ html, rawTex, displayMode: false });
    return token;
  });

  // Step 4: Restore code tokens so marked renders code blocks/spans cleanly.
  const codeTokenRe = new RegExp(`${escapeRegExp(nonce)}CODE(\\d+)END`, 'g');
  stage = stage.replace(codeTokenRe, (_m, idxStr: string) => {
    return codeTokens[Number(idxStr)] ?? '';
  });

  const slugger = createHeadingSlugger();
  const engine = new Marked({
    gfm: true,
    breaks: false,
    renderer: createMarkdownRenderer(slugger, nonce, mathTokens),
  });
  let html = engine.parse(stage, { async: false });

  // Restore math tokens, unwrapping <p> around standalone display math blocks.
  const standaloneDisplayMathRe = new RegExp(
    `<p>\\s*(${escapeRegExp(nonce)}MATH(\\d+)END)\\s*</p>`,
    'g',
  );
  html = html.replace(
    standaloneDisplayMathRe,
    (_m, fullToken: string, idxStr: string) => {
      const entry = mathTokens[Number(idxStr)];
      if (!entry) return '';
      return entry.displayMode ? `${entry.html}\n` : `<p>${fullToken}</p>`;
    },
  );

  const mathTokenRe = new RegExp(`${escapeRegExp(nonce)}MATH(\\d+)END`, 'g');
  html = html.replace(mathTokenRe, (_m, idxStr: string) => {
    return mathTokens[Number(idxStr)]?.html ?? '';
  });

  // Restore widget tokens, stripping any accidental <p> wrapper.
  const wrappedWidgetRe = new RegExp(
    `(?:<p>\\s*)?${escapeRegExp(nonce)}WIDGET(\\d+)END(?:\\s*</p>)?`,
    'g',
  );
  html = html.replace(wrappedWidgetRe, (_m, idxStr: string) => {
    const name = widgetTokens[Number(idxStr)];
    if (!name) return '';
    return `<div class="article-widget-slot" data-widget="${escapeHtml(name)}"></div>`;
  });

  return html;
}
