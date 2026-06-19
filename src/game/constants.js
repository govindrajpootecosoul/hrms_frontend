import BBDW10P12 from './images/BBDW10P12.png';
import BBW64P12 from './images/BBW64P12.png';
import BCBS from './images/BCBS.png';
import BCU3 from './images/BCU3.png';
import BDW15P03 from './images/BDW15P03.png';
import BFT110P48 from './images/BFT110P48.png';
import CB4CMT20L from './images/CB4CMT20L.png';
import CBC100NL from './images/CBC100NL.png';

/** 8 pairs = 16 cards (4×4 grid). Images live in src/game/images/ */
export const CARD_PAIRS = [
  { key: 'BBDW10P12', label: 'BBDW10P12', image: BBDW10P12 },
  { key: 'BBW64P12', label: 'BBW64P12', image: BBW64P12 },
  { key: 'BCBS', label: 'BCBS', image: BCBS },
  { key: 'BCU3', label: 'BCU3', image: BCU3 },
  { key: 'BDW15P03', label: 'BDW15P03', image: BDW15P03 },
  { key: 'BFT110P48', label: 'BFT110P48', image: BFT110P48 },
  { key: 'CB4CMT20L', label: 'CB4CMT20L', image: CB4CMT20L },
  { key: 'CBC100NL', label: 'CBC100NL', image: CBC100NL },
];

/** Card back while face-down */
export const CARD_BACK = {
  emoji: '?',
};

export const FLIP_BACK_DELAY_MS = 800;

export const STORAGE_KEY_PREFIX = 'memoryMatch_best';

export const GRID_COLS = 4;
