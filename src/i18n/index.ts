import type { BlogPostMeta, Locale } from '../types/blog';

export type CategoryFilter = 'ALL' | BlogPostMeta['category'];

export type DinoPoseKey =
  | 'idle'
  | 'blink'
  | 'walk1'
  | 'walk2'
  | 'curious'
  | 'hop'
  | 'nibble'
  | 'sleep'
  | 'panic'
  | 'dizzy';

export interface SiteMessages {
  masthead: {
    postsNav: string;
    backToPosts: string;
    soundOff: string;
    soundOn: string;
    ambientStrip: string;
    crtLabel: string;
    themes: {
      night: string;
      silk: string;
      dusk: string;
    };
    langToggle: string;
  };
  neofetch: {
    command: string;
    host: string;
    labels: {
      edu: string;
      role: string;
      prev: string;
      focus: string;
      links: string;
    };
    edu: [string, string];
    role: string;
    prev: string;
    focus: string;
    social: {
      xhs: string;
      x: string;
      github: string;
    };
  };
  playground: {
    heading: string;
    state: string;
    asteroidDist: string;
    dodges: string;
    bonks: string;
    fed: string;
    poses: Record<DinoPoseKey, string>;
    summonMeteor: string;
    feedDino: string;
    degaussCrt: string;
    scrollHint: (n: number) => string;
  };
  posts: {
    sectionTitle: string;
    entriesCount: (n: number) => string;
    categories: Record<CategoryFilter, string>;
    searchPlaceholder: string;
    filesShown: (a: number, b: number) => string;
    emptyMsg: string;
    clearFilter: string;
    openFile: string;
    keyHint: string;
    selectPrompt: string;
  };
  reader: {
    outline: string;
    copy: string;
    copied: string;
    err: string;
    prev: string;
    next: string;
    backToIndex: string;
    bodyNoteEn: string;
  };
}

const LOCALE_STORAGE_KEY = 'lildinosaur_locale';

export function getInitialLocale(): Locale {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'zh' || saved === 'en') {
        return saved;
      }
    } catch {
      // Ignore storage read errors in restricted environments.
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  }

  return 'zh';
}

export function saveLocale(loc: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, loc);
  } catch {
    // Ignore storage write errors in restricted environments.
  }
}

export const MESSAGES: Record<Locale, SiteMessages> = {
  zh: {
    masthead: {
      postsNav: '[ /文章 ]',
      backToPosts: '[ <- /文章 ]',
      soundOff: '[ · 音效 ]',
      soundOn: '[ * 音效 ]',
      ambientStrip: '♪ 环境音 · CRT 谐波 + 机械按键音效',
      crtLabel: '[ crt ]',
      themes: {
        night: '夜',
        silk: '宣纸',
        dusk: '暮',
      },
      langToggle: '[ EN ]',
    },
    neofetch: {
      command: '$ neofetch --lildinosaur',
      host: 'LilDino$aur@nijingzhe.github.io',
      labels: {
        edu: '学历',
        role: '当前',
        prev: '曾任',
        focus: '兴趣',
        links: '社交',
      },
      edu: ['@浙江大学 丨 BME 22级', '@香港中文大学 丨 MSc AI'],
      role: 'PhySpace 丨 CTO',
      prev: 'Prev @Fellou Club 丨 Agent Engineer Intern',
      focus: 'Agent 丨 Infra 丨 F1 丨 卡丁车 丨 魔术 丨 CAD 丨 N1',
      social: {
        xhs: '小红书',
        x: '@LilDino5aur',
        github: 'NiJingzhe',
      },
    },
    playground: {
      heading: '// CRT 游乐场',
      state: '状态',
      asteroidDist: '小行星距离',
      dodges: '闪避',
      bonks: '砸晕',
      fed: '投喂',
      poses: {
        idle: '发呆',
        blink: '眨眼',
        walk1: '踱步',
        walk2: '踱步',
        curious: '好奇',
        hop: '蹦跳',
        nibble: '啃食',
        sleep: '打盹',
        panic: '惊慌!',
        dizzy: '眩晕 x_x',
      },
      summonMeteor: '[ * 召唤流星 ]',
      feedDino: '[ ~ 投喂恐龙 ]',
      degaussCrt: '[ ! 消磁 CRT ]',
      scrollHint: (n: number) => `滚动浏览 ~/posts · ${n} 篇文章`,
    },
    posts: {
      sectionTitle: '~/posts/ · 文件预览器',
      entriesCount: (n: number) => `${n} 篇`,
      categories: {
        ALL: '全部',
        SYSTEMS: '系统',
        AGENTS: '智能体',
        CRAFT: '工艺',
        NOTES: '随笔',
      },
      searchPlaceholder: '筛选标题、标签或文件名...',
      filesShown: (a: number, b: number) => `${a}/${b} 个文件`,
      emptyMsg: '没有匹配的文章。',
      clearFilter: '[ 清除筛选 ]',
      openFile: '[ -> 打开文章 ]',
      keyHint: '点击标题或封面 · / 筛选 · C crt · T 主题 · L 语言',
      selectPrompt: '请从左侧列表选择一篇文章进行预览。',
    },
    reader: {
      outline: '大纲',
      copy: '[ 复制 ]',
      copied: '[ 已复制 ]',
      err: '[ 失败 ]',
      prev: '<- 上一篇',
      next: '下一篇 ->',
      backToIndex: '.. /文章列表',
      bodyNoteEn: '',
    },
  },
  en: {
    masthead: {
      postsNav: '[ /posts ]',
      backToPosts: '[ <- /posts ]',
      soundOff: '[ · sound ]',
      soundOn: '[ * sound ]',
      ambientStrip: '♪ ambient · CRT harmonic + key sfx',
      crtLabel: '[ crt ]',
      themes: {
        night: 'night',
        silk: 'silk',
        dusk: 'dusk',
      },
      langToggle: '[ 中文 ]',
    },
    neofetch: {
      command: '$ neofetch --lildinosaur',
      host: 'LilDino$aur@nijingzhe.github.io',
      labels: {
        edu: 'EDU',
        role: 'ROLE',
        prev: 'PREV',
        focus: 'FOCUS',
        links: 'LINKS',
      },
      edu: ["@Zhejiang Univ. | BME '22", '@CUHK | MSc AI'],
      role: 'PhySpace | CTO',
      prev: 'Prev @Fellou Club | Agent Engineer Intern',
      focus: 'Agent | Infra | F1 | Karting | Magic | CAD | JLPT N1',
      social: {
        xhs: 'RedNote',
        x: '@LilDino5aur',
        github: 'NiJingzhe',
      },
    },
    playground: {
      heading: '// CRT PLAYGROUND',
      state: 'STATE',
      asteroidDist: 'ASTEROID DIST',
      dodges: 'DODGES',
      bonks: 'BONKS',
      fed: 'FED',
      poses: {
        idle: 'idle',
        blink: 'blink',
        walk1: 'walk',
        walk2: 'walk',
        curious: 'curious',
        hop: 'hop',
        nibble: 'nibble',
        sleep: 'sleep',
        panic: 'panic!',
        dizzy: 'dizzy x_x',
      },
      summonMeteor: '[ * summon meteor ]',
      feedDino: '[ ~ feed dino ]',
      degaussCrt: '[ ! degauss crt ]',
      scrollHint: (n: number) =>
        `scroll down to ~/posts · ${n} ${n === 1 ? 'entry' : 'entries'}`,
    },
    posts: {
      sectionTitle: '~/posts/ · file previewer',
      entriesCount: (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`,
      categories: {
        ALL: 'All',
        SYSTEMS: 'Systems',
        AGENTS: 'Agents',
        CRAFT: 'Craft',
        NOTES: 'Notes',
      },
      searchPlaceholder: 'filter title, tag, or file...',
      filesShown: (a: number, b: number) =>
        `${a}/${b} ${b === 1 ? 'file' : 'files'}`,
      emptyMsg: 'No matching entries.',
      clearFilter: '[ clear filter ]',
      openFile: '[ -> Open file ]',
      keyHint: 'Click title or cover · / filter · C crt · T theme · L lang',
      selectPrompt: 'Select an entry from the list to inspect.',
    },
    reader: {
      outline: 'OUTLINE',
      copy: '[ copy ]',
      copied: '[ copied ]',
      err: '[ err ]',
      prev: '<- prev',
      next: 'next ->',
      backToIndex: '.. /posts',
      bodyNoteEn: 'Note: Full article prose is currently written in Chinese.',
    },
  },
};
