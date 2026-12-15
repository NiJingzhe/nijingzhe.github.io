export const LOGO_WORDMARK = 'LilDino$aur';

export interface LogoSegment {
  text: string;
  accent?: boolean;
}

export const LOGO_WIREFRAME_ROWS: LogoSegment[][] = [
  [
    { text: '     __    _  __  ____   _               ' },
    { text: '_|_  ', accent: true },
    { text: '                    ' },
  ],
  [
    { text: '    / /   (_)/ / / __ \\ (_)____   ____  ' },
    { text: '/ __|', accent: true },
    { text: '  ____ _ __  __ ____ ' },
  ],
  [
    { text: '   / /   / // / / / / // // __ \\ / __ \\' },
    { text: '_\\__ \\', accent: true },
    { text: ' / __ `/ / / // __/  ' },
  ],
  [
    { text: '  / /___/ // / / /_/ // // / / // /_/ /' },
    { text: '|____/', accent: true },
    { text: '/ /_/ / /_/ // /     ' },
  ],
  [
    { text: ' /_____/_//_/ /_____//_//_/ /_/ \\____/ ' },
    { text: '  |  ', accent: true },
    { text: ' \\__,_/\\__,_/_/       ' },
  ],
];

export const LOGO_ASCII_BANNER: string[] = LOGO_WIREFRAME_ROWS.map((row) =>
  row.map((seg) => seg.text).join(''),
);

export type DinoFrameName = 'idle' | 'blink' | 'curious' | 'step';

const RAW_DINO_FRAMES: Record<DinoFrameName, string[]> = {
  idle: [
    '        .-----.    ',
    '       /  o    \\   ',
    '      |    ,___/   ',
    '.    ^/   /__      ',
    '|\\___/     /       ',
    ' \\________/        ',
    '   |_|  |_|        ',
  ],
  blink: [
    '        .-----.    ',
    '       /  -    \\   ',
    '      |    ,___/   ',
    '.    ^/   /__      ',
    '|\\___/     /       ',
    ' \\________/        ',
    '   |_|  |_|        ',
  ],
  curious: [
    '        .-----.  ? ',
    '       /  O    \\   ',
    '      |    ,___/   ',
    '.    ^/   />       ',
    '|\\___/     /       ',
    ' \\________/        ',
    '   |_|  |_|        ',
  ],
  step: [
    '        .-----.    ',
    '       /  ^    \\   ',
    '      |    ,___/   ',
    "'    ^/   /__      ",
    '|\\___/     /       ',
    ' \\________/        ',
    '   /_/   |_|       ',
  ],
};

function padRows(lines: string[], targetRows: number, targetCols: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < targetRows; i++) {
    out.push((lines[i] ?? '').slice(0, targetCols).padEnd(targetCols, ' '));
  }
  return out;
}

function padFrameGrid(
  frames: Record<DinoFrameName, string[]>,
): Record<DinoFrameName, string[]> {
  const allLines = Object.values(frames).flat();
  const maxWidth = allLines.reduce((max, line) => Math.max(max, line.length), 0);
  const maxRows = Object.values(frames).reduce(
    (max, lines) => Math.max(max, lines.length),
    0,
  );

  return {
    idle: padRows(frames.idle, maxRows, maxWidth),
    blink: padRows(frames.blink, maxRows, maxWidth),
    curious: padRows(frames.curious, maxRows, maxWidth),
    step: padRows(frames.step, maxRows, maxWidth),
  };
}

export const DINO_FRAMES: Record<DinoFrameName, string[]> = padFrameGrid(RAW_DINO_FRAMES);

export const DINO_MINI: string[] = [
  '     .--.  ',
  '    / o  \\ ',
  '.__/  ,__/ ',
  '  |_| |_|  ',
];

export const DINO_WALK_SMALL: [string[], string[]] = [
  [
    '    .--. ',
    '.__/ o  \\',
    '  /|  /| ',
  ],
  [
    '    .--. ',
    '.__/ o  \\',
    '   |\\  |\\',
  ],
];

export type CompanionPose =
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

export type DinoFacing = 'left' | 'right';

export interface CompanionSprite {
  rows: string[];
  eyeRow: number;
  eyeCol: number;
}

const COMPANION_ROWS = 6;
const COMPANION_COLS = 16;

const RIGHT_SPRITES_RAW: Record<CompanionPose, CompanionSprite> = {
  idle: {
    rows: [
      '      .----.    ',
      '     /  o   \\   ',
      '    |    ,__/   ',
      '.  ^/   />      ',
      '\\__/     /      ',
      '   |_|  |_|     ',
    ],
    eyeRow: 1,
    eyeCol: 8,
  },
  blink: {
    rows: [
      '      .----.    ',
      '     /  -   \\   ',
      '    |    ,__/   ',
      '.  ^/   />      ',
      '\\__/     /      ',
      '   |_|  |_|     ',
    ],
    eyeRow: 1,
    eyeCol: 8,
  },
  walk1: {
    rows: [
      '      .----.    ',
      '     /  o   \\   ',
      '    |    ,__/   ',
      "'  ^/   />      ",
      '\\__/     /      ',
      '  /_/    |_|    ',
    ],
    eyeRow: 1,
    eyeCol: 8,
  },
  walk2: {
    rows: [
      '      .----.    ',
      '     /  o   \\   ',
      '    |    ,__/   ',
      '.  ^/   /_      ',
      '\\__/     /      ',
      '   |_|  /_/     ',
    ],
    eyeRow: 1,
    eyeCol: 8,
  },
  curious: {
    rows: [
      '      .----.  ? ',
      '     /  O   \\   ',
      '    |    ,__/   ',
      '.  ^/   />      ',
      '\\__/     /      ',
      '   |_|  |_|     ',
    ],
    eyeRow: 1,
    eyeCol: 8,
  },
  hop: {
    rows: [
      '      .----.    ',
      '     /  ^   \\   ',
      '    |    ,__/   ',
      "'  ^/   />      ",
      '\\__/___/_/      ',
      '  /_/           ',
    ],
    eyeRow: 1,
    eyeCol: 8,
  },
  nibble: {
    rows: [
      '                ',
      '      .----.    ',
      '.  ^ /  o   \\   ',
      '\\___/   ,___/   ',
      '  |_|  |_|      ',
      '        `"      ',
    ],
    eyeRow: 2,
    eyeCol: 8,
  },
  sleep: {
    rows: [
      '                ',
      '            z   ',
      '     .----.     ',
      '    /  -   \\    ',
      '.__/__ ,___/    ',
      ' \\________/     ',
    ],
    eyeRow: 3,
    eyeCol: 7,
  },
  panic: {
    rows: [
      '      .----.    ',
      '     /  O   \\   ',
      '    |    ,___/  ',
      '\\  ^/  \\//      ',
      ' \\__/    /      ',
      '   /_/  /_/     ',
    ],
    eyeRow: 1,
    eyeCol: 8,
  },
  dizzy: {
    rows: [
      '       *   *    ',
      '                ',
      '     .----.     ',
      '.   /  x   \\    ',
      '\\__/___,___/    ',
      '  /_|    |_\\    ',
    ],
    eyeRow: 3,
    eyeCol: 7,
  },
};

const MIRROR_CHAR_MAP: Record<string, string> = {
  '/': '\\',
  '\\': '/',
  '(': ')',
  ')': '(',
  '<': '>',
  '>': '<',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
  '`': "'",
  "'": '`',
};

function mirrorLine(line: string): string {
  const chars = Array.from(line);
  const out: string[] = [];
  for (let i = chars.length - 1; i >= 0; i--) {
    const ch = chars[i] ?? ' ';
    out.push(MIRROR_CHAR_MAP[ch] ?? ch);
  }
  return out.join('');
}

function normalizeCompanionMap(): Record<DinoFacing, Record<CompanionPose, CompanionSprite>> {
  const right = {} as Record<CompanionPose, CompanionSprite>;
  const left = {} as Record<CompanionPose, CompanionSprite>;

  (Object.keys(RIGHT_SPRITES_RAW) as CompanionPose[]).forEach((pose) => {
    const raw = RIGHT_SPRITES_RAW[pose];
    const rows = padRows(raw.rows, COMPANION_ROWS, COMPANION_COLS);
    right[pose] = {
      rows,
      eyeRow: raw.eyeRow,
      eyeCol: raw.eyeCol,
    };
    left[pose] = {
      rows: rows.map(mirrorLine),
      eyeRow: raw.eyeRow,
      eyeCol: COMPANION_COLS - 1 - raw.eyeCol,
    };
  });

  return { right, left };
}

export const DINO_COMPANION_SPRITES: Record<
  DinoFacing,
  Record<CompanionPose, CompanionSprite>
> = normalizeCompanionMap();

const RAW_NEOFETCH_LINES: string[] = [
  '            .------------.      ',
  '           /    .---.     \\     ',
  '          |    (  @  )     |    ',
  "          |     '---'      |    ",
  '         ^|          ,____/     ',
  '        / |         /           ',
  '       ^  |        |  />        ',
  '      /   |    $   | /          ',
  '.    ^    |        |/           ',
  '|\\  /     |        |            ',
  '| \\/_______\\______/             ',
  ' \\_______________/              ',
  '     |___|   |___|              ',
  '     /___/   /___/              ',
];

function buildNeofetchArt(rawLines: string[], targetWidth = 32): LogoSegment[][] {
  const accentChars = new Set(['@', '^', '$']);
  return rawLines.map((raw) => {
    const line = raw.slice(0, targetWidth).padEnd(targetWidth, ' ');
    const segments: LogoSegment[] = [];
    let buffer = '';
    let bufferAccent = false;

    for (const ch of line) {
      const isAccent = accentChars.has(ch);
      if (buffer.length > 0 && isAccent !== bufferAccent) {
        segments.push(bufferAccent ? { text: buffer, accent: true } : { text: buffer });
        buffer = '';
      }
      buffer += ch;
      bufferAccent = isAccent;
    }

    if (buffer.length > 0) {
      segments.push(bufferAccent ? { text: buffer, accent: true } : { text: buffer });
    }
    return segments;
  });
}

export const NEOFETCH_DINO_ART: LogoSegment[][] = buildNeofetchArt(RAW_NEOFETCH_LINES, 32);

