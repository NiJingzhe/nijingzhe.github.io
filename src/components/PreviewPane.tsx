import React from 'react';
import { MESSAGES } from '../i18n';
import type { BlogPost, Locale } from '../types/blog';
import { CodecText } from './CodecText';
import { InteractiveTitle, type TitleNudgeToken } from './FileList';
import { ScrambleText } from './ScrambleText';

interface CoverViewportProps {
  cover: string;
  coverAlt: string;
  filename: string;
  variant: 'preview' | 'reader';
  onClick?: () => void;
}

export const CoverViewport: React.FC<CoverViewportProps> = ({
  cover,
  coverAlt,
  filename,
  variant,
  onClick,
}) => {
  const frameClass =
    variant === 'preview'
      ? 'cover-viewport preview-cover-frame'
      : 'cover-viewport reader-cover-frame';
  const imgClass =
    variant === 'preview'
      ? 'cover-img-fade preview-cover-img'
      : 'cover-img-fade reader-cover-img';

  return (
    <>
      <div className="cover-strip">
        <span className="cover-strip-name">{filename} · 16:10</span>
      </div>

      {onClick ? (
        <button
          type="button"
          className={`${frameClass} cover-viewport--clickable`}
          onClick={onClick}
          aria-label={`Open article for ${filename}`}
          data-dino-ledge={variant === 'preview' ? `cover-${filename}` : undefined}
        >
          <img key={cover} src={cover} alt={coverAlt} className={imgClass} />
        </button>
      ) : (
        <div className={frameClass}>
          <img key={cover} src={cover} alt={coverAlt} className={imgClass} />
        </div>
      )}
    </>
  );
};

interface PreviewPaneProps {
  locale: Locale;
  post: BlogPost | null;
  onOpenPost: (slug: string) => void;
  nudgeToken?: TitleNudgeToken | null;
}

export const PreviewPane: React.FC<PreviewPaneProps> = ({
  locale,
  post,
  onOpenPost,
  nudgeToken,
}) => {
  const t = MESSAGES[locale].posts;

  if (!post) {
    return (
      <section className="preview-pane" aria-label="File inspector">
        <p className="inspector-summary">{t.selectPrompt}</p>
      </section>
    );
  }

  const displayTitle = locale === 'en' ? (post.titleEn ?? post.title) : post.title;
  const displaySummary = locale === 'en' ? (post.summaryEn ?? post.summary) : post.summary;
  const isNudged = nudgeToken && nudgeToken.slug === post.slug;

  return (
    <section className="preview-pane" aria-label="File inspector">
      <CoverViewport
        cover={post.cover}
        coverAlt={post.coverAlt}
        filename={post.filename}
        variant="preview"
        onClick={() => onOpenPost(post.slug)}
      />

      <div className="inspector-body">
        <button
          type="button"
          className="inspector-title-btn"
          onClick={() => onOpenPost(post.slug)}
        >
          {isNudged ? (
            <h1 className="inspector-title">
              <InteractiveTitle
                text={displayTitle}
                slug={post.slug}
                nudgeToken={nudgeToken}
              />
            </h1>
          ) : (
            <CodecText
              as="h1"
              className="inspector-title"
              text={displayTitle}
              durationMs={420}
              playBlip
            />
          )}
        </button>

        <div className="inspector-meta">
          <span>{post.date}</span>
          <span>·</span>
          <span>{post.readTime}</span>
          <span>·</span>
          <span>{post.sizeKb}</span>
          <span>·</span>
          <span>[{post.tags.join(', ')}]</span>
        </div>

        <p className="inspector-summary">{displaySummary}</p>

        <div className="inspector-actions">
          <button
            type="button"
            className="action-link-btn"
            onClick={() => onOpenPost(post.slug)}
          >
            <ScrambleText text={t.openFile} />
          </button>
          <span className="inspector-key-hint">{t.keyHint}</span>
        </div>
      </div>
    </section>
  );
};
