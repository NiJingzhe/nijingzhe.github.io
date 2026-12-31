import React, { useRef } from 'react';
import { MESSAGES, type CategoryFilter } from '../i18n';
import type { BlogPost, Locale } from '../types/blog';
import { ScrambleText } from './ScrambleText';

interface PostListProps {
  locale: Locale;
  posts: BlogPost[];
  categories: BlogPost['category'][];
  selectedSlug: string | null;
  category: CategoryFilter;
  onCategoryChange: (cat: CategoryFilter) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectPost: (slug: string) => void;
  onOpenPost: (slug: string) => void;
  onFocusLedge: (el: HTMLElement | null) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

export const PostList: React.FC<PostListProps> = ({
  locale,
  posts,
  categories,
  selectedSlug,
  category,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  onSelectPost,
  onOpenPost,
  onFocusLedge,
  searchInputRef,
}) => {
  const t = MESSAGES[locale].posts;
  const perchRef = useRef<HTMLSpanElement>(null);

  return (
    <section id="posts" className="posts-section" aria-labelledby="posts-heading">
      <div className="posts-section-header">
        <h1 id="posts-heading">~/posts</h1>
        <span className="post-count" aria-live="polite">{t.entriesCount(posts.length)}</span>
        <span
          ref={perchRef}
          className="posts-perch"
          data-dino-ledge={selectedSlug}
          aria-hidden="true"
        />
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
              aria-label={t.clearFilter}
            >
              [esc]
            </button>
          )}
        </div>
      </div>

      {categories.length > 1 && (
        <div className="filter-tabs">
          {['ALL' as const, ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              className="filter-tab"
              onClick={() => onCategoryChange(cat)}
            >
              <ScrambleText text={t.categories[cat]} />
            </button>
          ))}
        </div>
      )}

      {posts.length === 0 ? (
        <div className="posts-empty">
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
        <ul className="post-list">
          {posts.map((post) => {
            const title = locale === 'en' ? post.titleEn ?? post.title : post.title;
            const summary = locale === 'en' ? post.summaryEn ?? post.summary : post.summary;

            const highlight = () => {
              onSelectPost(post.slug);
              const perch = perchRef.current;
              if (perch && perch.getBoundingClientRect().top > 72) onFocusLedge(perch);
            };

            return (
              <li key={post.slug}>
                <article>
                  <a
                    href={`#post=${encodeURIComponent(post.slug)}`}
                    className="post-card"
                    aria-labelledby={`title-${post.slug}`}
                    data-selected={post.slug === selectedSlug}
                    onFocus={highlight}
                    onBlur={() => onFocusLedge(null)}
                    onMouseEnter={highlight}
                    onMouseLeave={() => onFocusLedge(null)}
                    onClick={(e) => {
                      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      onOpenPost(post.slug);
                    }}
                  >
                    <div className="post-copy">
                      <h2 id={`title-${post.slug}`} className="post-title">
                        {title}
                      </h2>
                      <p className="post-summary">{summary}</p>
                      <span className="post-meta">
                        <time dateTime={post.date}>{post.date}</time> · {post.readTime}
                      </span>
                    </div>
                    <div className="post-cover">
                      <img src={post.cover} alt={post.coverAlt} loading="lazy" />
                    </div>
                  </a>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
