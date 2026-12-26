import { useId } from 'react';
import type { ArtKey } from '@/data/fixtures';

/**
 * Local illustrative scenes (stand-in for `coverImageUrl`).
 *
 * One geometry set per scene, three rendering modes so each concept keeps its own imagery language:
 *   paper — layered warm paper-cut landscape (Concept A)
 *   shape — bold flat geometry with rounded forms (Concept B)
 *   line  — fine technical line drawing (Concept C)
 *
 * No people, no faces, no photographs: nothing here can be mistaken for evidence or a real beneficiary.
 */
export type ArtMode = 'paper' | 'shape' | 'line';

type Role =
  | 'sky'
  | 'sun'
  | 'far'
  | 'mid'
  | 'near'
  | 'ground'
  | 'body'
  | 'roof'
  | 'accent'
  | 'detail'
  | 'water';

type El =
  | { t: 'p'; role: Role; d: string }
  | { t: 'c'; role: Role; cx: number; cy: number; r: number }
  | { t: 'r'; role: Role; x: number; y: number; w: number; h: number; rx?: number }
  | { t: 'e'; role: Role; cx: number; cy: number; rx: number; ry: number };

const p = (role: Role, d: string): El => ({ t: 'p', role, d });
const c = (role: Role, cx: number, cy: number, r: number): El => ({ t: 'c', role, cx, cy, r });
const r = (role: Role, x: number, y: number, w: number, h: number, rx = 0): El => ({ t: 'r', role, x, y, w, h, rx });
const e = (role: Role, cx: number, cy: number, rx: number, ry: number): El => ({ t: 'e', role, cx, cy, rx, ry });

const FAR = 'M0 380 C120 330 260 350 380 370 C520 392 660 330 800 360 L800 600 L0 600Z';
const MID = 'M0 440 C140 400 300 430 440 450 C580 470 700 410 800 430 L800 600 L0 600Z';
const NEAR = 'M0 520 C160 490 320 530 480 528 C620 526 720 496 800 508 L800 600 L0 600Z';

const tree = (x: number, y: number, s = 1): El[] => [
  r('detail', x - 3 * s, y, 6 * s, 52 * s),
  c('mid', x, y - 6 * s, 30 * s),
  c('near', x + 14 * s, y + 8 * s, 22 * s),
];

const scenes: Record<ArtKey, El[]> = {
  library: [
    c('sun', 620, 150, 64),
    p('far', FAR),
    p('mid', MID),
    ...tree(110, 400, 1.2),
    r('body', 250, 330, 320, 150),
    p('roof', 'M226 336 L410 244 L594 336Z'),
    r('accent', 290, 384, 66, 96, 4),
    r('accent', 388, 376, 140, 66, 4),
    p('detail', 'M388 409 H528 M423 376 V442 M458 376 V442 M493 376 V442'),
    p('near', NEAR),
    r('accent', 560, 530, 110, 16, 3),
    r('detail', 572, 514, 92, 16, 3),
    r('accent', 586, 498, 70, 16, 3),
    ...tree(700, 430, 0.9),
  ],
  water: [
    c('sun', 170, 140, 60),
    p('far', FAR),
    p('mid', MID),
    r('body', 470, 250, 100, 64, 10),
    p('roof', 'M456 254 Q520 214 584 254Z'),
    p('detail', 'M488 314 L470 450 M552 314 L570 450 M498 380 H542'),
    p('detail', 'M520 314 V452 H330'),
    p('water', 'M0 492 C200 462 400 530 800 480 L800 540 C400 590 200 520 0 548Z'),
    e('accent', 300, 466, 110, 18),
    c('accent', 330, 400, 10),
    c('accent', 360, 370, 7),
    p('near', NEAR),
    ...tree(660, 400, 1),
    ...tree(90, 420, 1.1),
  ],
  classroom: [
    c('sun', 640, 140, 58),
    p('far', FAR),
    p('mid', MID),
    r('body', 150, 336, 500, 140),
    r('roof', 126, 312, 548, 28, 3),
    r('accent', 186, 372, 70, 56, 3),
    r('accent', 286, 372, 70, 56, 3),
    r('accent', 444, 372, 70, 56, 3),
    r('accent', 544, 372, 70, 56, 3),
    r('detail', 372, 392, 56, 84, 3),
    p('detail', 'M400 130 V312 M400 130 L460 150 L400 170'),
    p('near', NEAR),
    r('body', 90, 540, 80, 12, 2),
    r('detail', 100, 552, 6, 28),
    r('detail', 154, 552, 6, 28),
    ...tree(716, 430, 1),
  ],
  meal: [
    c('sun', 180, 150, 60),
    p('far', FAR),
    p('mid', MID),
    r('near', 120, 440, 560, 28, 4),
    r('detail', 150, 468, 10, 100, 2),
    r('detail', 640, 468, 10, 100, 2),
    p('body', 'M300 318 H500 V392 Q500 432 462 432 H338 Q300 432 300 392Z'),
    e('roof', 400, 318, 112, 16),
    p('detail', 'M286 346 H300 M500 346 H514'),
    p('detail', 'M365 292 C348 264 384 252 366 220 M410 292 C394 262 428 250 412 218 M455 292 C440 266 470 254 456 226'),
    p('accent', 'M150 440 A52 52 0 0 0 254 440Z'),
    p('accent', 'M546 440 A52 52 0 0 0 650 440Z'),
    p('accent', 'M52 600 L52 540 Q52 520 72 520 H728 Q748 520 748 540 V600Z'),
  ],
  scholarship: [
    c('sun', 400, 230, 110),
    p('far', FAR),
    p('mid', MID),
    r('body', 520, 290, 120, 80, 4),
    p('roof', 'M508 296 L580 248 L652 296Z'),
    r('accent', 548, 322, 28, 48, 2),
    p('detail', 'M580 248 V206 M580 206 L610 216 L580 226'),
    p('ground', 'M330 600 C380 520 300 490 420 450 C500 424 470 400 540 372 L560 372 C500 410 540 430 450 470 C360 510 450 540 410 600Z'),
    p('near', NEAR),
    p('body', 'M400 560 C350 520 270 520 200 540 V440 C270 420 350 424 400 456Z'),
    p('accent', 'M400 560 C450 520 530 520 600 540 V440 C530 420 450 424 400 456Z'),
    p('detail', 'M400 456 V560'),
    p('detail', 'M232 470 C280 462 330 466 372 484 M232 498 C280 490 330 494 372 512'),
    p('detail', 'M432 484 C474 466 524 462 568 470 M432 512 C474 494 524 490 568 498'),
  ],
  health: [
    c('sun', 640, 140, 56),
    p('far', FAR),
    p('mid', MID),
    r('body', 250, 330, 300, 140),
    p('roof', 'M230 338 L400 262 L570 338Z'),
    r('accent', 368, 392, 64, 78, 3),
    r('accent', 278, 372, 56, 48, 3),
    r('accent', 466, 372, 56, 48, 3),
    r('detail', 384, 292, 32, 10, 2),
    r('detail', 395, 281, 10, 32, 2),
    p('near', NEAR),
    r('body', 560, 520, 150, 80, 10),
    r('accent', 626, 536, 18, 48, 2),
    r('accent', 611, 551, 48, 18, 2),
    ...tree(110, 404, 1.2),
  ],
  playground: [
    c('sun', 160, 140, 58),
    p('far', FAR),
    p('mid', MID),
    p('detail', 'M230 470 L310 290 H520 L600 470 M310 290 L270 470 M520 290 L560 470'),
    p('detail', 'M350 290 V400 M480 290 V400'),
    r('accent', 322, 400, 56, 12, 3),
    r('accent', 452, 400, 56, 12, 3),
    p('near', NEAR),
    p('body', 'M610 520 L650 420 H690 L760 520Z'),
    p('detail', 'M650 420 V520'),
    ...tree(90, 410, 1.1),
    c('accent', 560, 560, 14),
    c('accent', 600, 574, 10),
  ],
  bridge: [
    c('sun', 640, 130, 56),
    p('far', FAR),
    p('mid', MID),
    p('water', 'M0 470 C200 450 300 520 400 520 C500 520 600 450 800 470 L800 560 C600 540 500 600 400 600 C300 600 200 540 0 560Z'),
    p('body', 'M110 440 C210 340 590 340 690 440 V462 C590 366 210 366 110 462Z'),
    p('detail', 'M140 420 C230 340 570 340 660 420 M200 380 V440 M270 358 V420 M340 348 V412 M400 345 V410 M460 348 V412 M530 358 V420 M600 380 V440'),
    p('near', NEAR),
    ...tree(90, 420, 1.2),
    ...tree(716, 420, 1.1),
  ],
};

const styles: Record<ArtMode, Record<Role | 'bg', { fill: string; stroke?: string; sw?: number; op?: number }>> = {
  paper: {
    bg: { fill: '#F1DFC7' },
    sky: { fill: '#F1DFC7' },
    sun: { fill: '#E3A57F' },
    far: { fill: '#D9C3A5' },
    mid: { fill: '#9DB3A2' },
    near: { fill: '#668A76' },
    ground: { fill: '#D6B994' },
    body: { fill: '#A65C3A' },
    roof: { fill: '#7E4026' },
    accent: { fill: '#F9F0E4' },
    detail: { fill: 'none', stroke: '#3F3128', sw: 4 },
    water: { fill: '#8FB0A6' },
  },
  shape: {
    bg: { fill: '#EAF1E8' },
    sky: { fill: '#EAF1E8' },
    sun: { fill: '#D9E7B3' },
    far: { fill: '#BFD6C0' },
    mid: { fill: '#5E9378' },
    near: { fill: '#174E41' },
    ground: { fill: '#D9E7B3' },
    body: { fill: '#F8F5EC' },
    roof: { fill: '#D9E7B3' },
    accent: { fill: '#174E41' },
    detail: { fill: 'none', stroke: '#163D35', sw: 5 },
    water: { fill: '#8DBBA5' },
  },
  line: {
    bg: { fill: '#F8F9F6' },
    sky: { fill: '#F8F9F6' },
    sun: { fill: '#E4F0EB', stroke: '#417A79', sw: 1.6 },
    far: { fill: 'none', stroke: '#9FB1AA', sw: 1.4 },
    mid: { fill: '#E4F0EB', stroke: '#417A79', sw: 1.6 },
    near: { fill: '#F8F9F6', stroke: '#213640', sw: 1.8 },
    ground: { fill: 'none', stroke: '#417A79', sw: 1.4 },
    body: { fill: '#FFFFFF', stroke: '#213640', sw: 1.8 },
    roof: { fill: '#E4F0EB', stroke: '#213640', sw: 1.8 },
    accent: { fill: 'none', stroke: '#417A79', sw: 1.6 },
    detail: { fill: 'none', stroke: '#213640', sw: 1.6 },
    water: { fill: '#E4F0EB', stroke: '#417A79', sw: 1.4 },
  },
};

export const artLabels: Record<ArtKey, string> = {
  library: 'góc thư viện nhỏ với kệ sách và chồng sách',
  water: 'tháp nước, bể chứa và dòng nước',
  classroom: 'dãy phòng học nhỏ với mái sửa mới',
  meal: 'nồi cơm lớn, hơi nóng và những chiếc bát',
  scholarship: 'cuốn sách mở trước con đường dẫn tới trường',
  health: 'trạm y tế nhỏ và hộp sơ cứu',
  playground: 'khung xích đu và cầu trượt',
  bridge: 'cây cầu bộ hành nhỏ bắc qua suối',
};

interface ArtworkProps {
  art: ArtKey;
  mode: ArtMode;
  className?: string;
  /** Decorative by default; pass a label to expose it as an image. */
  label?: string;
  /** Crop focus for `slice` scaling, e.g. "50% 70%". */
  focus?: string;
}

export function Artwork({ art, mode, className, label, focus = '50% 60%' }: ArtworkProps) {
  const uid = useId().replace(/:/g, '');
  const st = styles[mode];
  const lineMode = mode === 'line';

  const props = (role: Role) => {
    const s = st[role];
    return {
      fill: s.fill,
      stroke: s.stroke,
      strokeWidth: s.stroke ? s.sw : undefined,
      strokeLinecap: 'round' as const,
      strokeLinejoin: 'round' as const,
      vectorEffect: s.stroke ? ('non-scaling-stroke' as const) : undefined,
    };
  };

  return (
    <svg
      className={className}
      viewBox="0 0 800 600"
      preserveAspectRatio="xMidYMid slice"
      style={{ objectPosition: focus, display: 'block', width: '100%', height: '100%' }}
      role={label ? 'img' : undefined}
      aria-label={label ? `${label} (tranh minh họa: ${artLabels[art]})` : undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {mode === 'paper' ? (
        <defs>
          <filter id={`g${uid}`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix values="0 0 0 0 0.25  0 0 0 0 0.19  0 0 0 0 0.15  0 0 0 0.35 0" />
          </filter>
        </defs>
      ) : null}
      <rect width="800" height="600" fill={st.bg.fill} />
      {lineMode ? (
        <g stroke="#C6D0CB" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.75">
          {[100, 200, 300, 400, 500, 600, 700].map((x) => (
            <path key={`x${x}`} d={`M${x} 0 V600`} strokeDasharray="2 8" vectorEffect="non-scaling-stroke" />
          ))}
          {[100, 200, 300, 400, 500].map((y) => (
            <path key={`y${y}`} d={`M0 ${y} H800`} strokeDasharray="2 8" vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      ) : null}
      {scenes[art].map((el, i) => {
        const pr = props(el.role);
        switch (el.t) {
          case 'p':
            return <path key={i} d={el.d} {...pr} />;
          case 'c':
            return <circle key={i} cx={el.cx} cy={el.cy} r={el.r} {...pr} />;
          case 'e':
            return <ellipse key={i} cx={el.cx} cy={el.cy} rx={el.rx} ry={el.ry} {...pr} />;
          case 'r':
            return <rect key={i} x={el.x} y={el.y} width={el.w} height={el.h} rx={el.rx} {...pr} />;
        }
      })}
      {mode === 'paper' ? (
        <rect width="800" height="600" filter={`url(#g${uid})`} opacity="0.5" style={{ mixBlendMode: 'multiply' }} />
      ) : null}
    </svg>
  );
}
