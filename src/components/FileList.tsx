import React, { useEffect, useRef, useState } from 'react';
import { animateMorph } from '../engine/asciiMorph';
import { MESSAGES, type CategoryFilter } from '../i18n';
import type { BlogPost, Locale } from '../types/blog';
import { ScrambleText } from './ScrambleText';

export type { CategoryFilter };

export interface TitleNudgeToken {
  slug: string;
  x: number;
  tick: number;
}

const CATEGORY_IDS: CategoryFilter[] = ['ALL', 'SYSTEMS', 'AGENTS', 'CRAFT', 'NOTES'];

const NUDGE_GLYPHS = '·:-=+*';

interface InteractiveTitleProps {
  text: string;
  nudgeToken?: TitleNudgeToken | null;
  slug: string;
}

export const InteractiveTitle: React.FC<InteractiveTitleProps> = ({
  text,
  nudgeToken,
  slug,
}) => {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const [rendered, setRendered] = useState(text);
  const cancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setRendered(text);
  }, [text]);

  useEffect(() => {
    if (!nudgeToken || nudgeToken.slug !== slug || !hostRef.current) return;

    const rect = hostRef.current.getBoundingClientRect();
    const rel =
      rect.width > 0
        ? Math.max(0, Math.min(1, (nudgeToken.x - rect.left) / rect.width))
        : 0.5;
    const chars = Array.from(text);
    if (chars.length === 0) return;

    const center = Math.round(rel * (chars.length - 1));
    const radius = 2;

    cancelRef.current?.();
    cancelRef.current = animateMorph(
      280,
      (progress) => {
        if (progress >= 1) {
          setRendered(text);
          return;
        }
        const wave = Math.sin(progress * Math.PI);
        const out = chars.map((ch, idx) => {
          if (ch === ' ') return ch;
          const dist = Math.abs(idx - center);
          if (dist <= radius && wave > 0.28) {
            const gIdx =
              Math.floor(progress * 10 + idx * 3 + nudgeToken.tick) % NUDGE_GLYPHS.length;
            return NUDGE_GLYPHS[gIdx];
          }
          return ch;
        });
        setRendered(out.join(''));
      },
      () => {
        setRendered(text);
      },
    );

    return () => {
      cancelRef.current?.();
    };
  }, [nudgeToken, slug, text]);

  return (
    <span ref={hostRef} className="interactive-title-text">
      {rendered}
    </span>
  );
};

interface FileListProps {
  locale: Locale;
  posts: BlogPost[];
  totalCount: number;
  selectedSlug: string | null;
  category: CategoryFilter;
  onCategoryChange: (cat: CategoryFilter) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectPost: (slug: string, playTick?: boolean) => void;
  onOpenPost: (slug: string) => void;
  onFocusLedge?: (el: HTMLElement | null) => void;
  nudgeToken?: TitleNudgeToken | null;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

export const FileList: React.FC<FileListProps> = ({
  locale,
  posts,
  totalCount,
  selectedSlug,
  category,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  onSelectPost,
  onOpenPost,
  onFocusLedge,
  nudgeToken,
  searchInputRef,
}) => {
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const titleRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const hoverLockRef = useRef(false);
  const prevSelectedSlugRef = useRef<string | null>(selectedSlug);
  const t = MESSAGES[locale].posts;

  useEffect(() => {
    const prevSlug = prevSelectedSlugRef.current;
    prevSelectedSlugRef.current = selectedSlug;

    if (!selectedSlug || prevSlug === selectedSlug || hoverLockRef.current) {
      hoverLockRef.current = false;
      return;
    }
    const el = rowRefs.current.get(selectedSlug);
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedSlug]);

  return (
    <section className="file-pane" aria-label="Post directory">
      <div className="filter-tabs" role="tablist" aria-label="Category filter">
        {CATEGORY_IDS.map((catId) => (
          <button
            key={catId}
            type="button"
            role="tab"
            aria-selected={category === catId}
            className={`filter-tab ${category === catId ? 'is-active' : ''}`}
            onClick={() => onCategoryChange(catId)}
          >
            <ScrambleText text={t.categories[catId]} />
          </button>
        ))}
      </div>

      <div className="cli-search">
        <span className="cli-search-prompt" aria-hidden="true">/</span>
        <input
          ref={searchInputRef}
          type="text"
          className="cli-search-input"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
        />
        {searchQuery && (
          <button
            type="button"
            className="cli-search-clear"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
          >
            <ScrambleText text="[esc]" />
          </button>
        )}
      </div>

      <div className="file-count-line">
        <span>~/posts/</span>
        <span>{t.filesShown(posts.length, totalCount)}</span>
      </div>

      {posts.length === 0 ? (
        <div className="file-empty">
          <span>{t.emptyMsg}</span>
          <button
            type="button"
            className="action-link-btn"
            onClick={() => {
              onCategoryChange('ALL');
              onSearchChange('');
            }}
          >
            <ScrambleText text={t.clearFilter} />
          </button>
        </div>
      ) : (
        <ul className="file-list" role="listbox" aria-label="Blog posts">
          {posts.map((post) => {
            const isSelected = post.slug === selectedSlug;
            const displayTitle =
              locale === 'en' ? (post.titleEn ?? post.title) : post.title;
            return (
              <li key={post.slug} className="file-row-item">
                <div
                  ref={(node) => {
                    if (node) rowRefs.current.set(post.slug, node);
                    else rowRefs.current.delete(post.slug);
                  }}
                  role="option"
                  aria-selected={isSelected}
                  className={`file-row-btn ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => {
                    if (isSelected) {
                      onOpenPost(post.slug);
                    } else {
                      onSelectPost(post.slug, true);
                      onFocusLedge?.(titleRefs.current.get(post.slug) ?? null);
                    }
                  }}
                  onMouseEnter={() => {
                    if (!isSelected) {
                      hoverLockRef.current = true;
                      onSelectPost(post.slug, true);
                    }
                    onFocusLedge?.(titleRefs.current.get(post.slug) ?? null);
                  }}
                  onDoubleClick={() => onOpenPost(post.slug)}
                >
                  <div className="file-row-top">
                    <span className="file-caret" aria-hidden="true">
                      {isSelected ? '>' : ' '}
                    </span>
                    <span>{post.date}</span>
                    <span>·</span>
                    <span>{post.readTime}</span>
                  </div>

                  <a
                    ref={(node) => {
                      if (node) titleRefs.current.set(post.slug, node);
                      else titleRefs.current.delete(post.slug);
                    }}
                    href={`#post=${encodeURIComponent(post.slug)}`}
                    className="file-row-title file-row-title-link"
                    data-dino-ledge={post.slug}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenPost(post.slug);
                    }}
                  >
                    <InteractiveTitle
                      text={displayTitle}
                      slug={post.slug}
                      nudgeToken={nudgeToken}
                    />
                  </a>

                  <div className="file-row-sub">
                    <span className="file-cat-tag">[{t.categories[post.category]}]</span>
                    <span>{post.filename}</span>
                    <span>{post.sizeKb}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
