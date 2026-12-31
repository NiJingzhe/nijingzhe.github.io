import React, { useEffect, useMemo, useRef, useState } from 'react';
import { extractToc, renderMarkdown } from '../utils/markdown';
import { sfx } from '../engine/sfx';
import { MESSAGES } from '../i18n';
import type { BlogPost, Locale } from '../types/blog';
import { CodecText } from './CodecText';
import { ArticleWidget } from './ArticleWidgets';
import { runScrambleWave, ScrambleText, type ScrambleChar } from './ScrambleText';

interface ArticleReaderProps {
  locale: Locale;
  post: BlogPost;
  onBack: () => void;
  prevPost: BlogPost | null;
  nextPost: BlogPost | null;
  onSelectArticle: (slug: string) => void;
  onFocusLedge?: (el: HTMLElement | null) => void;
}

type ArticleSegment =
  | { type: 'html'; html: string }
  | { type: 'widget'; name: string };

const WIDGET_SLOT_RE = /<div class="article-widget-slot" data-widget="([a-z0-9-]+)"><\/div>/g;

function splitArticleSegments(html: string): ArticleSegment[] {
  const segments: ArticleSegment[] = [];
  let lastIndex = 0;
  WIDGET_SLOT_RE.lastIndex = 0;

  let match: RegExpExecArray | null = WIDGET_SLOT_RE.exec(html);
  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'html', html: html.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'widget', name: match[1] });
    lastIndex = match.index + match[0].length;
    match = WIDGET_SLOT_RE.exec(html);
  }

  if (lastIndex < html.length) {
    segments.push({ type: 'html', html: html.slice(lastIndex) });
  }
  return segments;
}

export const ArticleReader: React.FC<ArticleReaderProps> = ({
  locale,
  post,
  onBack,
  prevPost,
  nextPost,
  onSelectArticle,
  onFocusLedge,
}) => {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const lastFocusedLedgeRef = useRef<HTMLElement | null>(null);

  const renderedHtml = useMemo(() => renderMarkdown(post.content), [post.content]);
  const segments = useMemo(() => splitArticleSegments(renderedHtml), [renderedHtml]);
  const tocItems = useMemo(() => extractToc(post.content), [post.content]);
  const [activeHeadingId, setActiveHeadingId] = useState<string>(() => tocItems[0]?.id ?? '');

  const t = MESSAGES[locale].reader;
  const catLabel = MESSAGES[locale].posts.categories[post.category];
  const displayTitle = locale === 'en' ? (post.titleEn ?? post.title) : post.title;
  const displaySummary = locale === 'en' ? (post.summaryEn ?? post.summary) : post.summary;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setActiveHeadingId(tocItems[0]?.id ?? '');
    lastFocusedLedgeRef.current = null;
    const rafId = window.requestAnimationFrame(() => {
      if (titleRef.current) {
        lastFocusedLedgeRef.current = titleRef.current;
        onFocusLedge?.(titleRef.current);
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [post.slug, tocItems, onFocusLedge]);

  useEffect(() => {
    const updateActiveHeading = () => {
      const threshold = 110;
      let currentId = tocItems[0]?.id ?? '';
      for (const item of tocItems) {
        const el = document.getElementById(item.id);
        if (el) {
          const top = el.getBoundingClientRect().top;
          if (top <= threshold) {
            currentId = item.id;
          }
        }
      }
      if (currentId) {
        setActiveHeadingId(currentId);
      }

      let targetLedge: HTMLElement | null = null;
      if (window.scrollY < 180) {
        targetLedge = titleRef.current;
      } else {
        const h2Nodes = bodyRef.current?.querySelectorAll<HTMLElement>('.markdown-chunk h2') ?? [];
        const comfortMax = (window.innerHeight || 900) * 0.72;
        for (const h2 of h2Nodes) {
          const top = h2.getBoundingClientRect().top;
          if (top >= 84 && top <= comfortMax) {
            targetLedge = h2;
            break;
          }
        }
        if (!targetLedge && currentId) {
          const fallbackEl = document.getElementById(currentId);
          if (fallbackEl) targetLedge = fallbackEl;
        }
      }

      if (targetLedge && targetLedge !== lastFocusedLedgeRef.current) {
        lastFocusedLedgeRef.current = targetLedge;
        onFocusLedge?.(targetLedge);
      }
    };

    updateActiveHeading();
    window.addEventListener('scroll', updateActiveHeading, { passive: true });
    return () => window.removeEventListener('scroll', updateActiveHeading);
  }, [tocItems, onFocusLedge]);

  useEffect(() => {
    const container = bodyRef.current;
    if (!container) return;

    const cleanups: Array<() => void> = [];
    const chunks = container.querySelectorAll('.markdown-chunk');

    chunks.forEach((chunk) => {
      const h2Blocks = chunk.querySelectorAll('h2');
      h2Blocks.forEach((h2, idx) => {
        h2.setAttribute('data-dino-ledge', h2.id || `h2-${post.slug}-${idx}`);
      });

      const tables = chunk.querySelectorAll('table');
      tables.forEach((table) => {
        if (table.parentElement?.classList.contains('table-wrap')) return;
        const wrapper = document.createElement('div');
        wrapper.className = 'table-wrap';
        table.parentNode?.insertBefore(wrapper, table);
        wrapper.appendChild(table);
      });

      const preBlocks = chunk.querySelectorAll('pre');
      preBlocks.forEach((pre) => {
        const existingBtn = pre.querySelector<HTMLButtonElement>('.code-copy-btn');
        if (existingBtn) existingBtn.remove();

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'code-copy-btn';
        btn.dataset.label = t.copy;
        btn.textContent = t.copy;

        const renderButtonChars = (chars: ScrambleChar[]) => {
          btn.replaceChildren(
            ...chars.map((c) => {
              if (!c.scrambled) return document.createTextNode(c.ch);
              const span = document.createElement('span');
              span.className = `scramble-glyph ${c.cjkWidth ? 'scramble-glyph--cjk' : ''}`.trim();
              span.setAttribute('aria-hidden', 'true');
              span.textContent = c.ch;
              return span;
            }),
          );
        };

        let resetTimer: number | null = null;
        let cancelScramble: (() => void) | null = null;

        const handleHover = () => {
          cancelScramble?.();
          const label = btn.dataset.label ?? t.copy;
          cancelScramble = runScrambleWave(label, renderButtonChars, () => {
            cancelScramble = null;
          });
        };

        const handleCopy = async () => {
          cancelScramble?.();
          cancelScramble = null;
          const codeText = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
          try {
            await navigator.clipboard.writeText(codeText);
            sfx.tick();
            btn.dataset.label = t.copied;
            btn.textContent = t.copied;
            if (resetTimer !== null) window.clearTimeout(resetTimer);
            resetTimer = window.setTimeout(() => {
              btn.dataset.label = t.copy;
              btn.textContent = t.copy;
            }, 1800);
          } catch {
            btn.dataset.label = t.err;
            btn.textContent = t.err;
          }
        };

        btn.addEventListener('mouseenter', handleHover);
        btn.addEventListener('focusin', handleHover);
        btn.addEventListener('click', handleCopy);
        pre.appendChild(btn);

        cleanups.push(() => {
          cancelScramble?.();
          btn.removeEventListener('mouseenter', handleHover);
          btn.removeEventListener('focusin', handleHover);
          btn.removeEventListener('click', handleCopy);
          if (resetTimer !== null) window.clearTimeout(resetTimer);
          btn.remove();
        });
      });
    });

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [post.slug, renderedHtml, t.copy, t.copied, t.err]);

  const handleTocClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      sfx.tick();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveHeadingId(id);
      lastFocusedLedgeRef.current = target;
      onFocusLedge?.(target);
    }
  };

  const prevTitle = prevPost
    ? locale === 'en'
      ? (prevPost.titleEn ?? prevPost.title)
      : prevPost.title
    : '';
  const nextTitle = nextPost
    ? locale === 'en'
      ? (nextPost.titleEn ?? nextPost.title)
      : nextPost.title
    : '';

  return (
    <main className="wrap main-content" aria-label="Article reader">
      <div className="reader-layout">
        <aside className="reader-toc-sidebar" aria-label="Article outline">
          {tocItems.length > 0 && (
            <>
              <h2 className="toc-heading">{t.outline}</h2>
              <ul className="toc-list">
                {tocItems.map((item) => {
                  const isActive = item.id === activeHeadingId;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className={`toc-link ${item.level === 3 ? 'toc-link--h3' : ''} ${isActive ? 'is-active' : ''}`}
                        onClick={(e) => handleTocClick(e, item.id)}
                      >
                        <span className="toc-caret" aria-hidden="true">
                          {isActive ? '>' : ' '}
                        </span>
                        <span>{item.text}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </aside>

        <article className="reader-column">
          <header className="reader-header">
            <div className="reader-meta-line">
              <span>[{catLabel}]</span>
              <span>·</span>
              <span>{post.date}</span>
              <span>·</span>
              <span>{post.readTime}</span>
              <span>·</span>
              <span>{post.sizeKb}</span>
              <span>·</span>
              <span>[{post.tags.join(', ')}]</span>
            </div>

            <h1
              ref={titleRef}
              className="reader-title"
              data-dino-ledge="reader-title"
              data-dino-home="true"
            >
              <CodecText
                as="span"
                text={displayTitle}
                durationMs={480}
                playBlip
              />
            </h1>

            <p className="reader-lead">{displaySummary}</p>
          </header>

          {tocItems.length > 0 && (
            <details className="toc-inline">
              <summary>▸ {t.outline} ({tocItems.length})</summary>
              <ul className="toc-list">
                {tocItems.map((item) => {
                  const isActive = item.id === activeHeadingId;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className={`toc-link ${item.level === 3 ? 'toc-link--h3' : ''} ${isActive ? 'is-active' : ''}`}
                        onClick={(e) => handleTocClick(e, item.id)}
                      >
                        <span className="toc-caret" aria-hidden="true">
                          {isActive ? '>' : ' '}
                        </span>
                        <span>{item.text}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}

          <div className="reader-cover-block">
            <div className="cover-strip">
              <span className="cover-strip-name">{post.filename} · 16:10</span>
            </div>
            <div className="cover-viewport">
              <img key={post.cover} src={post.cover} alt={post.coverAlt} className="reader-cover-img" />
            </div>
          </div>

          {locale === 'en' && t.bodyNoteEn && (
            <p className="reader-lang-note">{t.bodyNoteEn}</p>
          )}

          <div ref={bodyRef} className="markdown-body">
            {segments.map((seg, idx) =>
              seg.type === 'widget' ? (
                <ArticleWidget key={`widget-${seg.name}-${idx}`} name={seg.name} locale={locale} />
              ) : (
                <div
                  key={`chunk-${idx}`}
                  className="markdown-chunk"
                  dangerouslySetInnerHTML={{ __html: seg.html }}
                />
              ),
            )}
          </div>

          <nav className="reader-footer-nav" aria-label="Adjacent articles">
            <button
              type="button"
              className="reader-nav-link"
              disabled={!prevPost}
              onClick={() => prevPost && onSelectArticle(prevPost.slug)}
              title={prevTitle}
            >
              <ScrambleText text={`${t.prev}${prevTitle ? ` · ${prevTitle}` : ''}`} />
            </button>

            <button type="button" className="nav-bracket-btn" onClick={onBack}>
              <ScrambleText text={t.backToIndex} />
            </button>

            <button
              type="button"
              className="reader-nav-link"
              disabled={!nextPost}
              onClick={() => nextPost && onSelectArticle(nextPost.slug)}
              title={nextTitle}
            >
              <ScrambleText text={`${nextTitle ? `${nextTitle} · ` : ''}${t.next}`} />
            </button>
          </nav>
        </article>
      </div>
    </main>
  );
};
