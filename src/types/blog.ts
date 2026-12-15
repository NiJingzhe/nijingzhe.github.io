export type PhosphorTheme = 'night' | 'silk' | 'dusk';
export type AppView = 'index' | 'post';
export type Locale = 'zh' | 'en';

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface BlogPostMeta {
  slug: string;
  filename: string;      // e.g. "2026-11-28_rebuilding-blog-crt-ascii.md"
  title: string;
  titleEn?: string;
  date: string;          // YYYY-MM-DD
  category: 'SYSTEMS' | 'AGENTS' | 'CRAFT' | 'NOTES';
  tags: string[];
  cover: string;         // e.g. "/covers/rebuilding-blog-crt-ascii.png"
  coverAlt: string;
  summary: string;
  summaryEn?: string;
  readTime: string;      // e.g. "6 min"
  sizeKb: string;        // e.g. "4.8 KB"
}

export interface BlogPost extends BlogPostMeta {
  content: string;
}
