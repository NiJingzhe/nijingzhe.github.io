import React, { useEffect, useState } from 'react';
import { MESSAGES } from '../i18n';
import type { AppView, Locale, PhosphorTheme } from '../types/blog';
import { ScrambleText } from './ScrambleText';

interface MastheadProps {
  view: AppView;
  locale: Locale;
  onToggleLocale: () => void;
  theme: PhosphorTheme;
  onCycleTheme: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  crtEnabled: boolean;
  onToggleCrt: () => void;
  onNavigateIndex: () => void;
  onScrollToPosts: () => void;
}

const THEME_GLYPH: Record<PhosphorTheme, string> = {
  night: '◐',
  silk: '○',
  dusk: '◑',
};

function formatClock(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const Masthead: React.FC<MastheadProps> = ({
  view,
  locale,
  onToggleLocale,
  theme,
  onCycleTheme,
  sfxEnabled,
  onToggleSfx,
  crtEnabled,
  onToggleCrt,
  onNavigateIndex,
  onScrollToPosts,
}) => {
  const [clock, setClock] = useState<string>(formatClock);
  const t = MESSAGES[locale].masthead;

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatClock());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <header className="masthead">
      <div className="wrap">
        <div className="masthead-inner">
          <div className="masthead-left">
            <button
              type="button"
              className="masthead-brand"
              onClick={onNavigateIndex}
              title="LilDino$aur"
            >
              LilDino<span className="masthead-dollar">$</span>aur
            </button>
            <span className="masthead-sep masthead-sep--domain" aria-hidden="true">·</span>
            <span className="masthead-domain">nijingzhe.github.io</span>
            <span className="masthead-sep masthead-sep--clock" aria-hidden="true">·</span>
            <span className="masthead-clock" aria-label="Local time">
              {clock}
            </span>
          </div>

          <nav className="masthead-right" aria-label="Primary controls">
            <button
              type="button"
              className="nav-bracket-btn"
              onClick={onScrollToPosts}
            >
              <ScrambleText text={view === 'post' ? t.backToPosts : t.postsNav} />
            </button>

            <button
              type="button"
              className={`nav-bracket-btn ${sfxEnabled ? 'is-active' : ''}`}
              onClick={onToggleSfx}
              aria-pressed={sfxEnabled}
            >
              <ScrambleText text={sfxEnabled ? t.soundOn : t.soundOff} />
            </button>

            <button
              type="button"
              className={`nav-bracket-btn ${crtEnabled ? 'is-active' : ''}`}
              onClick={onToggleCrt}
              aria-pressed={crtEnabled}
            >
              <ScrambleText text={t.crtLabel} />
            </button>

            <button
              type="button"
              className="nav-bracket-btn"
              onClick={onCycleTheme}
              title="Cycle theme (T)"
              aria-label={`Theme: ${t.themes[theme]}`}
            >
              <ScrambleText text={`${THEME_GLYPH[theme]} ${t.themes[theme]}`} />
            </button>

            <button
              type="button"
              className="nav-bracket-btn"
              onClick={onToggleLocale}
              title="Switch language (L)"
              aria-label={`Language: ${locale}`}
            >
              <ScrambleText text={t.langToggle} />
            </button>
          </nav>
        </div>

        {sfxEnabled && (
          <div className="masthead-ambient-strip">
            {t.ambientStrip}
          </div>
        )}
      </div>
    </header>
  );
};
