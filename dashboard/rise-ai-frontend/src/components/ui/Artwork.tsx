import { artLabels, type ArtKey } from '@/lib/artwork-display';

type Role =
  | 'bg'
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

const tree = (x: number, y: number, s = 1): El[] => [
  r('accent', x - 3 * s, y, 6 * s, 52 * s),
  c('mid', x, y - 6 * s, 30 * s),
  c('near', x + 14 * s, y + 8 * s, 22 * s),
];

const scenes: Record<ArtKey, El[]> = {
  // 1. Library / Education: Interior space, tall arched window with morning light, grand bookshelves, open book on study desk
  library: [
    // Arched Library Window with warm lime natural light
    p('body', 'M160 140 C160 60 300 60 300 140 V290 H160 Z'),
    p('roof', 'M174 146 C174 80 286 80 286 146 V278 H174 Z'),
    p('detail', 'M230 76 V278 M174 180 H286 M174 230 H286'),
    // Diagonal beam of natural morning light
    p('body', 'M174 278 L60 520 L380 520 L286 278 Z'),
    // Grand Floor-to-Ceiling Bookshelf
    r('accent', 380, 90, 340, 380, 8),
    p('mid', 'M374 96 C374 74 726 74 726 96 Z'),
    r('mid', 390, 190, 320, 12, 2),
    r('mid', 390, 290, 320, 12, 2),
    r('mid', 390, 390, 320, 12, 2),
    // Shelf 1 Books
    r('roof', 404, 112, 22, 78, 2),
    r('body', 428, 120, 18, 70, 2),
    r('far', 448, 108, 26, 82, 2),
    r('water', 476, 126, 20, 64, 2),
    r('body', 498, 116, 24, 74, 2),
    r('roof', 532, 122, 20, 68, 2),
    p('far', 'M558 132 L580 190 H562 L542 136 Z'),
    r('water', 600, 138, 48, 52, 2),
    r('roof', 654, 110, 26, 80, 2),
    r('body', 682, 118, 20, 72, 2),
    // Shelf 2 Books
    r('water', 406, 214, 28, 76, 2),
    r('body', 436, 222, 20, 68, 2),
    r('roof', 458, 210, 32, 80, 2),
    r('far', 492, 218, 24, 72, 2),
    r('body', 530, 272, 68, 18, 2),
    r('roof', 536, 254, 60, 18, 2),
    r('water', 542, 238, 52, 16, 2),
    r('far', 614, 212, 24, 78, 2),
    r('body', 640, 224, 22, 66, 2),
    r('roof', 664, 216, 34, 74, 2),
    // Shelf 3 Books
    r('far', 408, 312, 22, 78, 2),
    r('far', 432, 312, 22, 78, 2),
    r('far', 456, 312, 22, 78, 2),
    r('far', 480, 312, 22, 78, 2),
    r('roof', 518, 324, 26, 66, 2),
    r('body', 546, 318, 20, 72, 2),
    r('water', 578, 330, 70, 60, 3),
    r('body', 660, 316, 24, 74, 2),
    r('roof', 686, 322, 20, 68, 2),
    // Potted Indoor Plant
    p('mid', 'M324 380 L320 440 H366 L362 380 Z'),
    r('accent', 316, 372, 54, 10, 2),
    p('accent', 'M343 372 C320 330 280 340 270 370 C290 380 320 360 343 372 Z'),
    p('mid', 'M343 372 C350 310 390 310 400 340 C390 360 365 355 343 372 Z'),
    p('far', 'M343 372 C330 290 355 270 365 310 C355 330 350 350 343 372 Z'),
    // Foreground Study Reading Table & Stool
    r('accent', 60, 420, 410, 18, 4),
    r('mid', 74, 438, 382, 14),
    r('accent', 80, 452, 18, 120, 3),
    r('accent', 424, 452, 18, 120, 3),
    r('mid', 220, 490, 90, 12, 3),
    p('detail', 'M232 502 L224 580 M298 502 L306 580'),
    // Open Book on Study Desk
    p('body', 'M235 418 C200 410 170 414 162 400 V374 C170 388 200 384 235 392 Z'),
    p('body', 'M235 418 C270 410 300 414 308 400 V374 C300 388 270 384 235 392 Z'),
    p('accent', 'M235 392 V420'),
    p('roof', 'M235 420 C238 430 245 434 250 442'),
    p('detail', 'M176 388 H222 M174 394 H220 M176 400 H216 M248 388 H294 M250 394 H296 M252 400 H290'),
    // Study Lamp
    r('accent', 94, 412, 36, 8, 2),
    p('accent', 'M112 412 V350 C112 330 140 330 148 344'),
    p('roof', 'M142 344 L160 354 L148 368 L136 354 Z'),
    p('roof', 'M148 368 L130 420 H200 L160 354 Z'),
    // Pencil Mug
    r('roof', 330, 394, 22, 26, 2),
    p('detail', 'M336 394 L334 374 M342 394 L344 370 M348 394 L352 376'),
    // Floor Skirting
    r('mid', 0, 580, 800, 20),
  ],

  // 2. Water / Clean Water: Industrial water tower with steel truss, sand filtration cisterns, piping & community tap stand
  water: [
    c('sun', 160, 130, 54),
    p('far', 'M0 360 C180 320 340 350 500 330 C640 310 740 340 800 330 V600 H0 Z'),
    // Elevated Storage Tower
    r('body', 220, 140, 180, 110, 16),
    p('roof', 'M216 148 C216 108 404 108 404 148 Z'),
    p('detail', 'M240 144 V246 M234 160 H246 M234 180 H246 M234 200 H246 M234 220 H246 M234 240 H246'),
    r('water', 380, 156, 8, 80, 3),
    // Structural Steel Truss Frame
    p('accent', 'M236 250 L200 450 M384 250 L420 450'),
    p('mid', 'M280 250 L268 450 M340 250 L352 450'),
    p('accent', 'M224 310 H396 M212 374 H408 M200 436 H420'),
    p('mid', 'M224 310 L408 374 M396 310 L212 374 M212 374 L420 436 M408 374 L200 436'),
    // Downcomer Pipe
    r('water', 302, 250, 16, 200),
    // Multi-Stage Filtration Tanks
    r('body', 470, 220, 104, 150, 10),
    p('roof', 'M466 226 C466 200 578 200 578 226 Z'),
    c('roof', 522, 260, 14),
    r('far', 600, 250, 96, 120, 10),
    p('roof', 'M596 256 C596 234 700 234 700 256 Z'),
    // Pipes & Valves
    p('water', 'M318 340 H470 M574 290 H600'),
    r('accent', 582, 278, 10, 24, 2),
    // Flanking Trees
    ...tree(90, 404, 1.15),
    ...tree(720, 384, 1.1),
    // Reinforced Concrete Apron Platform
    r('mid', 80, 436, 650, 34, 6),
    r('near', 60, 470, 690, 130),
    // Tap Stand Pedestal
    r('body', 360, 380, 80, 70, 4),
    r('accent', 394, 360, 12, 40),
    r('accent', 330, 372, 140, 10, 2),
    // Brass Faucets & Flowing Streams
    p('roof', 'M344 382 V404 L340 408 M400 382 V404 L396 408 M456 382 V404 L452 408'),
    p('water', 'M340 408 V464 M396 408 V464 M452 408 V464'),
    // Stone Washing Basin & Ripples
    r('far', 300, 460, 200, 46, 6),
    e('water', 400, 476, 80, 12),
    // Water Pails
    p('roof', 'M236 450 L230 496 H266 L260 450 Z'),
    p('accent', 'M234 450 C234 436 262 436 262 450'),
    p('water', 'M536 454 L532 496 H564 L560 454 Z'),
  ],

  // 3. Infrastructure: Renovated schoolhouse pavilion, wide eaves, verandah columns, courtyard & flagpole
  classroom: [
    c('sun', 680, 130, 58),
    p('far', 'M0 340 C160 300 320 330 480 310 C620 290 720 320 800 300 V600 H0 Z'),
    ...tree(80, 354, 1.25),
    ...tree(730, 334, 1.2),
    // Schoolhouse Pavilion Roof & Louvers
    p('roof', 'M110 236 L400 150 L690 236 Z'),
    r('accent', 100, 232, 600, 14, 3),
    p('detail', 'M370 200 H430 M380 186 H420 M390 172 H410'),
    // School Wall Body
    r('body', 140, 244, 520, 170),
    // Verandah Square Columns
    r('accent', 170, 244, 22, 170),
    r('accent', 310, 244, 22, 170),
    r('accent', 470, 244, 22, 170),
    r('accent', 610, 244, 22, 170),
    // Windows & Central Entrance
    r('water', 210, 280, 80, 74, 4),
    p('detail', 'M250 280 V354 M210 316 H290'),
    r('mid', 350, 290, 100, 124, 4),
    p('body', 'M400 290 V414 M360 350 H390 M410 350 H440'),
    r('water', 510, 280, 80, 74, 4),
    p('detail', 'M550 280 V354 M510 316 H590'),
    // Plinth & Steps
    r('mid', 120, 414, 560, 20),
    r('accent', 330, 434, 140, 14, 2),
    // Paved Courtyard
    r('ground', 0, 448, 800, 152),
    p('detail', 'M60 490 H740 M40 540 H760'),
    // Flagpole & Banner
    r('accent', 230, 440, 26, 14, 3),
    p('accent', 'M243 110 V440'),
    p('roof', 'M243 114 L300 134 L243 154 Z'),
    // Courtyard Bench
    r('accent', 490, 474, 120, 14, 3),
    r('accent', 490, 450, 120, 12, 3),
    p('mid', 'M504 462 V514 M596 462 V514'),
  ],

  // 4. Meal / Food Security: Communal boarding dining table, bowls & chopsticks, cooking hearth, simmering cauldron, steamer
  meal: [
    // Pantry Shelving
    r('accent', 140, 110, 520, 12, 2),
    r('accent', 140, 200, 520, 12, 2),
    r('roof', 170, 70, 30, 40, 4),
    r('body', 210, 60, 38, 50, 4),
    r('water', 260, 76, 32, 34, 4),
    r('far', 480, 150, 36, 50, 4),
    r('roof', 530, 160, 28, 40, 4),
    r('body', 570, 146, 44, 54, 4),
    p('detail', 'M330 122 V166 M350 122 V166 M370 122 V166'),
    // Hearth Base
    r('mid', 260, 280, 280, 100, 8),
    // Steamer Basket (left)
    r('far', 160, 260, 84, 70, 6),
    e('roof', 202, 260, 42, 10),
    p('detail', 'M202 246 C202 230 214 220 208 206'),
    // Harvest Basket (right)
    p('far', 'M560 300 L570 340 H630 L640 300 Z'),
    c('roof', 586, 296, 14),
    c('accent', 612, 294, 16),
    c('water', 598, 282, 12),
    // Communal Cauldron
    p('accent', 'M300 240 H500 V280 C500 330 460 350 400 350 C340 350 300 330 300 280 Z'),
    p('roof', 'M284 250 H300 M500 250 H516'),
    e('roof', 400, 240, 104, 14),
    // Rising Steam Plumes
    p('detail', 'M360 220 C340 180 380 150 360 110 M400 216 C420 176 390 140 410 96 M440 220 C460 184 430 154 450 114'),
    // Dining Table
    r('accent', 40, 400, 720, 24, 6),
    r('mid', 60, 424, 680, 14),
    r('accent', 80, 438, 22, 140, 3),
    r('accent', 698, 438, 22, 140, 3),
    // Student Bowls & Utensils
    p('body', 'M120 400 C120 424 140 430 160 430 C180 430 200 424 200 400 Z'),
    p('roof', 'M208 396 L224 430 M214 396 L230 430'),
    p('roof', 'M260 400 C260 424 280 430 300 430 C320 430 340 424 340 400 Z'),
    p('body', 'M350 404 L366 426'),
    p('far', 'M366 394 H434 V408 C434 432 418 438 400 438 C382 438 366 432 366 408 Z'),
    e('body', 400, 394, 38, 8),
    p('accent', 'M400 378 L416 414'),
    p('roof', 'M460 400 C460 424 480 430 500 430 C520 430 540 424 540 400 Z'),
    p('body', 'M600 400 C600 424 620 430 640 430 C660 430 680 424 680 400 Z'),
    p('detail', 'M160 394 C154 382 166 374 160 362 M300 394 C294 382 306 374 300 362 M500 394 C494 382 506 374 500 362 M640 394 C634 382 646 374 640 362'),
  ],

  // 5. Scholarship: Scholar's desk, thick open textbook with bookmark, scroll, ruler & compass, winding path to academy
  scholarship: [
    c('sun', 280, 140, 74),
    p('body', 'M280 140 L160 30 M280 140 L240 20 M280 140 L340 20 M280 140 L410 40'),
    p('far', 'M0 320 C180 280 340 320 500 290 C640 270 740 310 800 290 V600 H0 Z'),
    p('mid', 'M0 380 C160 340 320 370 480 350 C620 330 720 360 800 340 V600 H0 Z'),
    // Road to Hilltop Academy
    p('roof', 'M120 600 C240 480 200 420 340 360 C420 326 460 300 520 280 L546 280 C480 306 440 334 370 370 C240 430 280 490 190 600 Z'),
    r('body', 520, 240, 70, 42, 3),
    p('accent', 'M512 242 L555 214 L598 242 Z'),
    p('roof', 'M555 214 V190 M555 190 L572 198 L555 206'),
    ...tree(370, 336, 0.8),
    ...tree(450, 306, 0.7),
    ...tree(660, 354, 1.1),
    // Scholar's Desk Surface
    r('accent', 40, 410, 720, 190),
    r('mid', 40, 400, 720, 14, 3),
    // Graduation Scroll (left)
    r('roof', 100, 468, 90, 26, 6),
    e('body', 190, 481, 6, 13),
    r('mid', 140, 464, 12, 34, 2),
    // Thick Open Textbook (center)
    p('body', 'M410 540 C350 500 270 500 230 520 V430 C270 410 350 414 410 446 Z'),
    p('body', 'M410 540 C470 500 550 500 590 520 V430 C550 410 470 414 410 446 Z'),
    p('accent', 'M410 446 V540'),
    p('roof', 'M410 540 C416 556 426 564 430 576'),
    p('far', 'M228 436 V524 M224 442 V528 M592 436 V524 M596 442 V528'),
    p('detail', 'M250 436 H386 M248 450 H384 M250 464 H380 M248 478 H376 M250 492 H360 M434 436 H570 M436 450 H572 M434 464 H566 M436 478 H568 M434 492 H540'),
    // Ruler & Compass
    r('far', 620, 450, 110, 18, 2),
    p('detail', 'M630 450 V456 M640 450 V460 M650 450 V456 M660 450 V460 M670 450 V456 M680 450 V460 M690 450 V456 M700 450 V460 M710 450 V456 M720 450 V460'),
    p('roof', 'M650 540 L670 490 L690 540 M660 514 H680'),
  ],

  // 6. Water Story / Featured Spotlight: Mountain spring waterfall, aqueduct pipeline, Village Fountain Pavilion, carved basin & amphoras
  waterStory: [
    c('sun', 210, 120, 66),
    p('far', 'M0 310 C160 250 320 290 460 270 C600 250 710 290 800 260 V600 H0 Z'),
    p('mid', 'M0 370 C140 330 300 350 440 340 C580 330 700 360 800 330 V600 H0 Z'),
    // Mountain Cascade
    p('water', 'M170 270 C165 300 185 330 180 370 L196 370 C200 330 180 300 186 270 Z'),
    // Aqueduct System
    r('accent', 230, 340, 16, 60, 2),
    r('accent', 280, 350, 16, 54, 2),
    r('accent', 330, 360, 16, 48, 2),
    p('water', 'M180 370 C240 370 290 384 360 390 L360 398 C290 392 240 378 180 378 Z'),
    // Terraced Gardens
    p('roof', 'M0 450 C120 420 220 440 320 430 L320 460 C220 470 120 450 0 480 Z'),
    p('water', 'M60 436 C100 450 160 450 200 460'),
    // Flourishing Trees
    ...tree(90, 384, 1.2),
    ...tree(329, 404, 0.9),
    ...tree(720, 374, 1.25),
    // Village Stone Terrace Platform
    r('accent', 360, 440, 340, 40, 6),
    r('mid', 340, 480, 380, 120),
    // Stepping Stones
    r('far', 140, 520, 54, 22, 8),
    r('far', 210, 534, 60, 24, 8),
    r('far', 284, 524, 58, 22, 8),
    // Covered Water Pavilion
    p('roof', 'M380 296 L530 200 L680 296 Z'),
    r('accent', 370, 292, 320, 12, 3),
    p('roof', 'M530 200 V174 M530 174 L544 182 L530 190'),
    r('accent', 400, 304, 22, 140),
    r('accent', 638, 304, 22, 140),
    p('accent', 'M400 330 Q530 300 660 330'),
    // Carved Stone Fountain Basin & Spouts
    r('body', 446, 380, 168, 74, 10),
    r('water', 456, 390, 148, 30, 6),
    r('roof', 488, 356, 14, 28, 3),
    r('roof', 558, 356, 14, 28, 3),
    p('body', 'M495 384 V410 M565 384 V410'),
    e('body', 495, 410, 16, 6),
    e('body', 565, 410, 16, 6),
    // Life Traces: Amphora Jars & Bucket & Bench
    p('roof', 'M374 426 C364 438 360 456 366 476 H402 C408 456 404 438 394 426 Z'),
    e('accent', 384, 426, 10, 4),
    p('body', 'M410 440 C404 450 402 464 406 476 H434 C438 464 436 450 430 440 Z'),
    p('far', 'M620 444 L614 478 H646 L640 444 Z'),
    p('accent', 'M616 444 C616 430 644 430 644 444'),
    r('accent', 656, 456, 70, 10, 2),
    p('mid', 'M666 466 V488 M716 466 V488'),
  ],

  // Fallbacks for other categories
  health: [
    c('sun', 640, 140, 56),
    p('far', 'M0 380 C120 330 260 350 380 370 C520 392 660 330 800 360 L800 600 L0 600Z'),
    p('mid', 'M0 440 C140 400 300 430 440 450 C580 470 700 410 800 430 L800 600 L0 600Z'),
    r('body', 250, 330, 300, 140),
    p('roof', 'M230 338 L400 262 L570 338Z'),
    r('accent', 368, 392, 64, 78, 3),
    r('accent', 278, 372, 56, 48, 3),
    r('accent', 466, 372, 56, 48, 3),
    r('detail', 384, 292, 32, 10, 2),
    r('detail', 395, 281, 10, 32, 2),
    p('near', 'M0 520 C160 490 320 530 480 528 C620 526 720 496 800 508 L800 600 L0 600Z'),
    r('body', 560, 520, 150, 80, 10),
    r('accent', 626, 536, 18, 48, 2),
    r('accent', 611, 551, 48, 18, 2),
    ...tree(110, 404, 1.2),
  ],
  playground: [
    c('sun', 160, 140, 58),
    p('far', 'M0 380 C120 330 260 350 380 370 C520 392 660 330 800 360 L800 600 L0 600Z'),
    p('mid', 'M0 440 C140 400 300 430 440 450 C580 470 700 410 800 430 L800 600 L0 600Z'),
    p('detail', 'M230 470 L310 290 H520 L600 470 M310 290 L270 470 M520 290 L560 470'),
    p('detail', 'M350 290 V400 M480 290 V400'),
    r('accent', 322, 400, 56, 12, 3),
    r('accent', 452, 400, 56, 12, 3),
    p('near', 'M0 520 C160 490 320 530 480 528 C620 526 720 496 800 508 L800 600 L0 600Z'),
    p('body', 'M610 520 L650 420 H690 L760 520Z'),
    p('detail', 'M650 420 V520'),
    ...tree(90, 410, 1.1),
    c('accent', 560, 560, 14),
    c('accent', 600, 574, 10),
  ],
  bridge: [
    c('sun', 640, 130, 56),
    p('far', 'M0 380 C120 330 260 350 380 370 C520 392 660 330 800 360 L800 600 L0 600Z'),
    p('mid', 'M0 440 C140 400 300 430 440 450 C580 470 700 410 800 430 L800 600 L0 600Z'),
    p('water', 'M0 470 C200 450 300 520 400 520 C500 520 600 450 800 470 L800 560 C600 540 500 600 400 600 C300 600 200 540 0 560Z'),
    p('body', 'M110 440 C210 340 590 340 690 440 V462 C590 366 210 366 110 462Z'),
    p('detail', 'M140 420 C230 340 570 340 660 420 M200 380 V440 M270 358 V420 M340 348 V412 M400 345 V410 M460 348 V412 M530 358 V420 M600 380 V440'),
    p('near', 'M0 520 C160 490 320 530 480 528 C620 526 720 496 800 508 L800 600 L0 600Z'),
    ...tree(90, 420, 1.2),
    ...tree(716, 420, 1.1),
  ],
};

const roleStyle: Record<Role, { fill: string; stroke?: string; sw?: number }> = {
  bg: { fill: 'var(--color-cb-soft)' },
  sky: { fill: 'var(--color-cb-soft)' },
  sun: { fill: 'var(--color-cb-lime)' },
  far: { fill: 'var(--color-cb-sage)' },
  mid: { fill: 'var(--color-cb-mid)' },
  near: { fill: 'var(--color-cb-forest)' },
  ground: { fill: 'var(--color-cb-soft-deep)' },
  body: { fill: 'var(--color-cb-ivory)' },
  roof: { fill: 'var(--color-cb-lime)' },
  accent: { fill: 'var(--color-cb-forest)' },
  detail: { fill: 'none', stroke: 'var(--color-cb-ink)', sw: 3 },
  water: { fill: 'var(--color-cb-water)' },
};

interface ArtworkProps {
  art: ArtKey;
  className?: string;
  label?: string;
}

export function Artwork({ art, className = '', label }: ArtworkProps) {
  const elements = scenes[art] ?? scenes.library;

  return (
    <svg
      className={className}
      viewBox="0 0 800 600"
      preserveAspectRatio="xMidYMid slice"
      role={label ? 'img' : undefined}
      aria-label={label ? `${label} (tranh minh họa: ${artLabels[art]})` : undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <rect width="800" height="600" fill="var(--color-cb-soft)" />
      {elements.map((el, i) => {
        const s = roleStyle[el.role];
        const isDetail = el.role === 'detail';

        switch (el.t) {
          case 'p':
            return (
              <path
                key={i}
                d={el.d}
                fill={isDetail ? 'none' : s.fill}
                stroke={isDetail ? s.stroke : undefined}
                strokeWidth={isDetail ? s.sw : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          case 'c':
            return (
              <circle
                key={i}
                cx={el.cx}
                cy={el.cy}
                r={el.r}
                fill={s.fill}
                stroke={s.stroke}
                strokeWidth={s.sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          case 'e':
            return (
              <ellipse
                key={i}
                cx={el.cx}
                cy={el.cy}
                rx={el.rx}
                ry={el.ry}
                fill={s.fill}
                stroke={s.stroke}
                strokeWidth={s.sw}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          case 'r':
            return (
              <rect
                key={i}
                x={el.x}
                y={el.y}
                width={el.w}
                height={el.h}
                rx={el.rx}
                fill={s.fill}
                stroke={isDetail ? s.stroke : undefined}
                strokeWidth={isDetail ? s.sw : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
        }
      })}
    </svg>
  );
}
