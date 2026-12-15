import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAllPosts } from './utils/markdown';
import { LOGO_WIREFRAME_ROWS, NEOFETCH_DINO_ART } from './engine/dinoArt';
import { sfx } from './engine/sfx';
import {
  getInitialLocale,
  MESSAGES,
  saveLocale,
  type CategoryFilter,
} from './i18n';
import type { AppView, Locale, PhosphorTheme } from './types/blog';
import { AsciiBackdrop } from './components/AsciiBackdrop';
import { AsteroidCursor } from './components/AsteroidCursor';
import { CrtOptics } from './components/CrtOptics';
import {
  DinoCompanion,
  type DinoCompanionHandle,
  type DinoTelemetry,
} from './components/DinoCompanion';
import { Masthead } from './components/Masthead';
import { FileList, type TitleNudgeToken } from './components/FileList';
import { PreviewPane } from './components/PreviewPane';
import { ArticleReader } from './components/ArticleReader';
import { ScrambleText } from './components/ScrambleText';
import { GitHubIcon, XiaohongshuIcon, XIcon } from './components/SocialIcons';

const THEME_STORAGE_KEY = 'lildinosaur_theme_v2';
const THEME_ORDER: PhosphorTheme[] = ['night', 'silk', 'dusk'];

const NEOFETCH_SWATCH_VARS = [
  '--bg',
  '--surface',
  '--rule',
  '--muted',
  '--soft',
  '--ink',
  '--link',
  '--accent',
];

function readInitialTheme(): PhosphorTheme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'night' || saved === 'silk' || saved === 'dusk') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'night';
}

function parseRouteFromHash(): { view: AppView; slug: string | null } {
  const hash = window.location.hash;
  if (hash.startsWith('#post=')) {
    const slug = decodeURIComponent(hash.slice('#post='.length));
    if (slug) return { view: 'post', slug };
  }
  return { view: 'index', slug: null };
}

export const App: React.FC = () => {
  const allPosts = useMemo(() => getAllPosts(), []);

  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [theme, setTheme] = useState<PhosphorTheme>(readInitialTheme);
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => sfx.isEnabled());
  const [degaussing, setDegaussing] = useState(false);
  const [meteorSignal, setMeteorSignal] = useState(0);
  const [telemetry, setTelemetry] = useState<DinoTelemetry>({
    pose: 'idle',
    pointerDist: null,
    dodges: 0,
    bonks: 0,
    fedCount: 0,
  });

  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [nudgeToken, setNudgeToken] = useState<TitleNudgeToken | null>(null);

  const initialRoute = useMemo(() => parseRouteFromHash(), []);
  const [view, setView] = useState<AppView>(() => {
    if (
      initialRoute.view === 'post' &&
      initialRoute.slug &&
      allPosts.some((p) => p.slug === initialRoute.slug)
    ) {
      return 'post';
    }
    return 'index';
  });

  const [activeSlug, setActiveSlug] = useState<string | null>(() => {
    if (
      initialRoute.view === 'post' &&
      initialRoute.slug &&
      allPosts.some((p) => p.slug === initialRoute.slug)
    ) {
      return initialRoute.slug;
    }
    return null;
  });

  const [selectedSlug, setSelectedSlug] = useState<string | null>(() => {
    if (initialRoute.slug && allPosts.some((p) => p.slug === initialRoute.slug)) {
      return initialRoute.slug;
    }
    return allPosts[0]?.slug ?? null;
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dinoHandleRef = useRef<DinoCompanionHandle | null>(null);
  const nudgeTimersRef = useRef<Map<HTMLElement, number>>(new Map());
  const degaussTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-crt', crtEnabled ? 'on' : 'off');
  }, [crtEnabled]);

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
    saveLocale(locale);
  }, [locale]);

  useEffect(() => {
    return () => {
      nudgeTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      nudgeTimersRef.current.clear();
      if (degaussTimerRef.current !== null) window.clearTimeout(degaussTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const route = parseRouteFromHash();
      if (
        route.view === 'post' &&
        route.slug &&
        allPosts.some((p) => p.slug === route.slug)
      ) {
        setView('post');
        setActiveSlug(route.slug);
        setSelectedSlug(route.slug);
      } else {
        setView('index');
        setActiveSlug(null);
      }
    };

    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [allPosts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPosts.filter((post) => {
      if (category !== 'ALL' && post.category !== category) return false;
      if (!q) return true;
      const haystack = [
        post.title,
        post.titleEn ?? '',
        post.filename,
        post.summary,
        post.summaryEn ?? '',
        post.category,
        ...post.tags,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allPosts, category, searchQuery]);

  useEffect(() => {
    if (filteredPosts.length === 0) return;
    if (!selectedSlug || !filteredPosts.some((p) => p.slug === selectedSlug)) {
      setSelectedSlug(filteredPosts[0].slug);
    }
  }, [filteredPosts, selectedSlug]);

  const selectedPost = useMemo(
    () => filteredPosts.find((p) => p.slug === selectedSlug) ?? filteredPosts[0] ?? null,
    [filteredPosts, selectedSlug],
  );

  const activePost = useMemo(
    () => (activeSlug ? allPosts.find((p) => p.slug === activeSlug) ?? null : null),
    [allPosts, activeSlug],
  );

  const { prevPost, nextPost } = useMemo(() => {
    if (!activePost) return { prevPost: null, nextPost: null };
    const idx = allPosts.findIndex((p) => p.slug === activePost.slug);
    return {
      prevPost: idx > 0 ? allPosts[idx - 1] : null,
      nextPost: idx >= 0 && idx < allPosts.length - 1 ? allPosts[idx + 1] : null,
    };
  }, [allPosts, activePost]);

  const handleToggleLocale = useCallback(() => {
    sfx.tick();
    setLocale((prev) => (prev === 'zh' ? 'en' : 'zh'));
  }, []);

  const handleCycleTheme = useCallback(() => {
    setTheme((prev) => {
      const idx = THEME_ORDER.indexOf(prev);
      const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      sfx.themeSwitch();
      return next;
    });
  }, []);

  const handleToggleSfx = useCallback(() => {
    const next = sfx.toggle();
    setSfxEnabled(next);
    if (next) sfx.tick();
  }, []);

  const handleToggleCrt = useCallback(() => {
    sfx.tick();
    setCrtEnabled((prev) => !prev);
  }, []);

  const handleSelectPost = useCallback((slug: string, playTick = true) => {
    setSelectedSlug((prev) => {
      if (prev !== slug && playTick) sfx.tick();
      return slug;
    });
  }, []);

  const handleFocusLedge = useCallback((el: HTMLElement | null) => {
    dinoHandleRef.current?.focusLedge(el);
  }, []);

  const handleTextNudge = useCallback((ledgeEl: HTMLElement, worldX: number) => {
    const ledgeSlug = ledgeEl.getAttribute('data-dino-ledge');
    if (
      ledgeSlug &&
      ledgeSlug !== 'hero' &&
      ledgeSlug !== 'reader-title' &&
      ledgeEl.tagName !== 'H2' &&
      !ledgeSlug.startsWith('cover-')
    ) {
      setNudgeToken({ slug: ledgeSlug, x: worldX, tick: Date.now() });
      return;
    }

    if (ledgeEl.tagName === 'H2' || ledgeEl.tagName === 'H1') {
      ledgeEl.classList.add('dino-nudged');
      const existing = nudgeTimersRef.current.get(ledgeEl);
      if (existing !== undefined) window.clearTimeout(existing);
      const timerId = window.setTimeout(() => {
        ledgeEl.classList.remove('dino-nudged');
        nudgeTimersRef.current.delete(ledgeEl);
      }, 320);
      nudgeTimersRef.current.set(ledgeEl, timerId);
    }
  }, []);

  const handleNavigateIndex = useCallback(() => {
    if (view !== 'index') sfx.back();
    setView('index');
    setActiveSlug(null);
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.requestAnimationFrame(() => {
      const home = document.querySelector<HTMLElement>('[data-dino-home="true"]');
      if (home) dinoHandleRef.current?.focusLedge(home);
    });
  }, [view]);

  const handleScrollToPosts = useCallback(() => {
    if (view !== 'index') {
      sfx.back();
      setView('index');
      setActiveSlug(null);
      if (window.location.hash) {
        window.history.pushState(null, '', window.location.pathname + window.location.search);
      }
      window.requestAnimationFrame(() => {
        document.getElementById('posts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return;
    }
    sfx.tick();
    document.getElementById('posts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [view]);

  const handleOpenPost = useCallback((slug: string) => {
    sfx.select();
    setSelectedSlug(slug);
    setActiveSlug(slug);
    setView('post');
    const targetHash = `#post=${encodeURIComponent(slug)}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, []);

  const handleSummonMeteor = useCallback(() => {
    setMeteorSignal((n) => n + 1);
    dinoHandleRef.current?.triggerMeteorPanic();
  }, []);

  const handleFeedDino = useCallback(() => {
    dinoHandleRef.current?.triggerFeed();
  }, []);

  const handleDegauss = useCallback(() => {
    sfx.degauss();
    setDegaussing(true);
    if (degaussTimerRef.current !== null) window.clearTimeout(degaussTimerRef.current);
    degaussTimerRef.current = window.setTimeout(() => {
      setDegaussing(false);
      degaussTimerRef.current = null;
    }, 720);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const isSearchFocused = target === searchInputRef.current;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (isSearchFocused) {
        if (e.key === 'Escape') {
          e.preventDefault();
          if (searchQuery) setSearchQuery('');
          else searchInputRef.current?.blur();
          return;
        }
        if (e.key === 'Enter' && selectedPost && view === 'index') {
          e.preventDefault();
          searchInputRef.current?.blur();
          handleOpenPost(selectedPost.slug);
          return;
        }
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && filteredPosts.length > 0) {
          e.preventDefault();
          const idx = filteredPosts.findIndex((p) => p.slug === selectedSlug);
          const delta = e.key === 'ArrowDown' ? 1 : -1;
          const nextIdx =
            idx < 0 ? 0 : (idx + delta + filteredPosts.length) % filteredPosts.length;
          handleSelectPost(filteredPosts[nextIdx].slug, true);
        }
        return;
      }

      if (isEditable) return;

      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleToggleSfx();
        return;
      }
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleToggleCrt();
        return;
      }
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        handleCycleTheme();
        return;
      }
      if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        handleToggleLocale();
        return;
      }

      if (view === 'post') {
        if (e.key === 'Escape') {
          e.preventDefault();
          handleNavigateIndex();
        } else if (e.key === '[' && prevPost) {
          e.preventDefault();
          handleOpenPost(prevPost.slug);
        } else if (e.key === ']' && nextPost) {
          e.preventDefault();
          handleOpenPost(nextPost.slug);
        }
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        document.getElementById('posts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape' && (searchQuery || category !== 'ALL')) {
        e.preventDefault();
        setSearchQuery('');
        setCategory('ALL');
        return;
      }

      if ((e.key === 'ArrowDown' || e.key === 'j') && filteredPosts.length > 0) {
        e.preventDefault();
        const idx = filteredPosts.findIndex((p) => p.slug === selectedSlug);
        const nextIdx = idx < 0 ? 0 : Math.min(idx + 1, filteredPosts.length - 1);
        const nextSlug = filteredPosts[nextIdx].slug;
        handleSelectPost(nextSlug, true);
        const ledge = document.querySelector<HTMLElement>(`[data-dino-ledge="${nextSlug}"]`);
        if (ledge) handleFocusLedge(ledge);
        return;
      }

      if ((e.key === 'ArrowUp' || e.key === 'k') && filteredPosts.length > 0) {
        e.preventDefault();
        const idx = filteredPosts.findIndex((p) => p.slug === selectedSlug);
        const nextIdx = idx < 0 ? 0 : Math.max(idx - 1, 0);
        const nextSlug = filteredPosts[nextIdx].slug;
        handleSelectPost(nextSlug, true);
        const ledge = document.querySelector<HTMLElement>(`[data-dino-ledge="${nextSlug}"]`);
        if (ledge) handleFocusLedge(ledge);
        return;
      }

      if (e.key === 'Enter' && selectedPost) {
        if (target?.tagName === 'BUTTON' || target?.tagName === 'A') return;
        e.preventDefault();
        handleOpenPost(selectedPost.slug);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    category,
    filteredPosts,
    handleCycleTheme,
    handleFocusLedge,
    handleNavigateIndex,
    handleOpenPost,
    handleSelectPost,
    handleToggleCrt,
    handleToggleLocale,
    handleToggleSfx,
    nextPost,
    prevPost,
    searchQuery,
    selectedPost,
    selectedSlug,
    view,
  ]);

  const msg = MESSAGES[locale];
  const nf = msg.neofetch;
  const pg = msg.playground;
  const postsMsg = msg.posts;
  const isDistAlert = telemetry.pointerDist !== null && telemetry.pointerDist < 180;

  return (
    <>
      <AsciiBackdrop theme={theme} />
      <CrtOptics crtEnabled={crtEnabled} theme={theme} degaussing={degaussing} />
      <AsteroidCursor theme={theme} meteorSignal={meteorSignal} />

      <div className={`app-root ${degaussing ? 'crt-degaussing' : ''}`}>
        <DinoCompanion
          onTextNudge={handleTextNudge}
          onTelemetry={setTelemetry}
          handleRef={dinoHandleRef}
        />

        <Masthead
          view={view}
          locale={locale}
          onToggleLocale={handleToggleLocale}
          theme={theme}
          onCycleTheme={handleCycleTheme}
          sfxEnabled={sfxEnabled}
          onToggleSfx={handleToggleSfx}
          crtEnabled={crtEnabled}
          onToggleCrt={handleToggleCrt}
          onNavigateIndex={handleNavigateIndex}
          onScrollToPosts={handleScrollToPosts}
        />

        {view === 'post' && activePost ? (
          <ArticleReader
            locale={locale}
            post={activePost}
            onBack={handleScrollToPosts}
            prevPost={prevPost}
            nextPost={nextPost}
            onSelectArticle={handleOpenPost}
            onFocusLedge={handleFocusLedge}
          />
        ) : (
          <div className="wrap">
            <section className="landing-hero" aria-label="LilDino$aur neofetch terminal">
              <div className="hero-top">
                <div className="hero-wireframe-wrap">
                  <pre className="ascii-block hero-wireframe" aria-label="LilDino$aur wordmark">
                    {LOGO_WIREFRAME_ROWS.map((segments, rIdx) => (
                      <React.Fragment key={rIdx}>
                        {segments.map((seg, sIdx) =>
                          seg.accent ? (
                            <span key={sIdx} className="hero-wireframe-accent">
                              {seg.text}
                            </span>
                          ) : (
                            <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                          ),
                        )}
                        {rIdx < LOGO_WIREFRAME_ROWS.length - 1 ? '\n' : null}
                      </React.Fragment>
                    ))}
                  </pre>
                </div>

                <div
                  className="hero-dino-perch"
                  data-dino-ledge="hero"
                  data-dino-home="true"
                  aria-hidden="true"
                />
              </div>

              <div className="ascii-divider" aria-hidden="true" />

              <div className="neofetch-block">
                <div className="neofetch-art-col">
                  <pre className="ascii-block neofetch-art" aria-hidden="true">
                    {NEOFETCH_DINO_ART.map((segments, rIdx) => (
                      <React.Fragment key={rIdx}>
                        {segments.map((seg, sIdx) =>
                          seg.accent ? (
                            <span key={sIdx} className="neofetch-art-accent">
                              {seg.text}
                            </span>
                          ) : (
                            <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                          ),
                        )}
                        {rIdx < NEOFETCH_DINO_ART.length - 1 ? '\n' : null}
                      </React.Fragment>
                    ))}
                  </pre>
                </div>

                <div className="neofetch-info-col">
                  <div className="neofetch-prompt">{nf.command}</div>
                  <div className="neofetch-host">{nf.host}</div>
                  <div className="neofetch-rule" aria-hidden="true" />

                  <dl className="neofetch-specs">
                    <dt>{nf.labels.edu}</dt>
                    <dd className="neofetch-edu-list">
                      <span>{nf.edu[0]}</span>
                      <span>{nf.edu[1]}</span>
                    </dd>

                    <dt>{nf.labels.role}</dt>
                    <dd>{nf.role}</dd>

                    <dt>{nf.labels.prev}</dt>
                    <dd>{nf.prev}</dd>

                    <dt>{nf.labels.focus}</dt>
                    <dd>{nf.focus}</dd>

                    <dt>{nf.labels.links}</dt>
                    <dd className="neofetch-social-row">
                      <a
                        className="neofetch-social-link"
                        href="https://xhslink.cn/o/AsvQfUFobDK"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <XiaohongshuIcon />
                        <ScrambleText text={nf.social.xhs} />
                      </a>
                      <a
                        className="neofetch-social-link"
                        href="https://x.com/LilDino5aur"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <XIcon />
                        <ScrambleText text={nf.social.x} />
                      </a>
                      <a
                        className="neofetch-social-link"
                        href="https://github.com/NiJingzhe"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <GitHubIcon />
                        <ScrambleText text={nf.social.github} />
                      </a>
                    </dd>
                  </dl>

                  <div className="neofetch-swatches" aria-hidden="true">
                    {NEOFETCH_SWATCH_VARS.map((cssVar) => (
                      <span
                        key={cssVar}
                        className={`neofetch-swatch ${cssVar === '--bg' ? 'neofetch-swatch--bg' : ''}`}
                        style={{ backgroundColor: `var(${cssVar})` }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="playground-strip" aria-label={pg.heading}>
                <div className="playground-telemetry">
                  <span className="playground-strip-heading">{pg.heading}</span>
                  <span className="playground-stat">
                    {pg.state}: <strong>{pg.poses[telemetry.pose]}</strong>
                  </span>
                  <span className="playground-stat">
                    {pg.asteroidDist}:{' '}
                    <strong className={isDistAlert ? 'is-alert' : ''}>
                      {telemetry.pointerDist === null
                        ? '--'
                        : `${Math.round(telemetry.pointerDist)}px`}
                    </strong>
                  </span>
                  <span className="playground-stat">
                    {pg.dodges}: <strong>{telemetry.dodges}</strong>
                  </span>
                  <span className="playground-stat">
                    {pg.bonks}: <strong>{telemetry.bonks}</strong>
                  </span>
                  <span className="playground-stat">
                    {pg.fed}: <strong>{telemetry.fedCount}</strong>
                  </span>
                </div>

                <div className="playground-controls">
                  <button
                    type="button"
                    className="playground-btn"
                    onClick={handleSummonMeteor}
                  >
                    <ScrambleText text={pg.summonMeteor} />
                  </button>
                  <button
                    type="button"
                    className="playground-btn"
                    onClick={handleFeedDino}
                  >
                    <ScrambleText text={pg.feedDino} />
                  </button>
                  <button
                    type="button"
                    className="playground-btn"
                    onClick={handleDegauss}
                  >
                    <ScrambleText text={pg.degaussCrt} />
                  </button>
                </div>
              </div>

              <div
                className="hero-roam-floor"
                data-dino-ledge="hero-floor"
                aria-hidden="true"
              />

              <div className="landing-scroll-cue">
                <button
                  type="button"
                  className="scroll-hint-btn"
                  onClick={handleScrollToPosts}
                >
                  <span className="scroll-hint-arrow" aria-hidden="true">v</span>
                  <ScrambleText text={pg.scrollHint(allPosts.length)} />
                </button>
              </div>
            </section>

            <section id="posts" className="posts-section" aria-label={postsMsg.sectionTitle}>
              <div className="posts-section-header">
                <span>{postsMsg.sectionTitle}</span>
                <span>{postsMsg.filesShown(filteredPosts.length, allPosts.length)}</span>
              </div>

              <div className="two-pane">
                <FileList
                  locale={locale}
                  posts={filteredPosts}
                  totalCount={allPosts.length}
                  selectedSlug={selectedPost?.slug ?? null}
                  category={category}
                  onCategoryChange={(cat) => {
                    sfx.tick();
                    setCategory(cat);
                  }}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  onSelectPost={handleSelectPost}
                  onOpenPost={handleOpenPost}
                  onFocusLedge={handleFocusLedge}
                  nudgeToken={nudgeToken}
                  searchInputRef={searchInputRef}
                />

                <PreviewPane
                  locale={locale}
                  post={selectedPost}
                  onOpenPost={handleOpenPost}
                  nudgeToken={nudgeToken}
                />
              </div>
            </section>
          </div>
        )}
      </div>
    </>
  );
};

export default App;
