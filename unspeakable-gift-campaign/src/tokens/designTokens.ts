/**
 * Design Tokens — New Life Church of Jesus Christ
 * Year-End Thanksgiving 2026: "THE UNSPEAKABLE GIFT"
 *
 * Style: Cinematic Fine Art + Modern Editorial
 * Primary Aspect Ratio: 16:9 Widescreen Landscape
 * Logical Coordinate Space: 1920 × 1080 (Full HD)
 * Master Export Resolution: 3840 × 2160 (4K UHD @ 2×)
 * TV Overscan Safe Margin: 5% (96 px horizontal, 54 px vertical)
 */

export const COLORS = {
  /** Deep midnight brown & charcoal canvas grounds */
  midnightCharcoal: '#0D0B09',
  midnightBrown: '#17120E',
  warmUmber: '#261D16',
  /** Muted forest and earthy shadow tones */
  mutedForest: '#1D271E',
  earthyShadow: '#1E1A15',
  /** Editorial ivory typography tones */
  warmIvory: '#FAF5EB',
  softIvory: '#EAE0CE',
  mutedIvory: '#CFC2AC',
  /** Refined antique gold & soft amber accents */
  antiqueGold: '#CFAF78',
  softGold: '#DFC596',
  burnishedGold: '#9E7E4C',
  softAmber: '#E0AE66',
  candlelightWarm: '#F3D29A',
  /** Official New Life Church green — sampled directly from supplied logo (#60BC67), used with restraint */
  newLifeGreen: '#60BC67',
  newLifeGreenMuted: '#4A8C50',
} as const;

export const TYPOGRAPHY = {
  /** Sophisticated editorial serif for THE UNSPEAKABLE GIFT & scripture */
  editorialSerif: "'Cormorant Garamond', 'Playfair Display', Georgia, serif",
  /** Clean modern sans-serif for supporting event & organizational typography */
  sans: "'Inter', 'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif",
} as const;

export const CANVAS = {
  /** Logical 16:9 Full HD coordinate space */
  width: 1920,
  height: 1080,
  /** 4K UHD master output target (2× scale) */
  masterWidth: 3840,
  masterHeight: 2160,
  /** Reduced preview target (0.5× scale) */
  previewWidth: 960,
  previewHeight: 540,
  /** Strict 5% TV overscan safe margin */
  safeMarginX: 96,
  safeMarginY: 54,
  /** Editorial left column anchor inside safe zone */
  editorialLeft: 112,
} as const;

export const CAMPAIGN_COPY = {
  organizationFull: 'NEW LIFE CHURCH OF JESUS CHRIST',
  eventTitle: 'YEAR-END THANKSGIVING 2026',
  eventDate: 'SUNDAY, DECEMBER 20, 2026',
  themePrefix: 'THE',
  themeMainLine1: 'UNSPEAKABLE',
  themeMainLine2: 'GIFT',
  themeTitleFull: 'THE UNSPEAKABLE GIFT',
  taglineLine1: '“A Celebration of His Love, A Testimony of His Grace,',
  taglineLine2: 'A Thanksgiving for His Salvation.”',
  taglineFull:
    '“A Celebration of His Love, A Testimony of His Grace, A Thanksgiving for His Salvation.”',
  scriptureQuote: '“Thanks be unto God for his unspeakable gift.”',
  scriptureRef: '2 CORINTHIANS 9:15 (KJV)',
  chapters: [
    {
      id: 'promised' as const,
      number: '01',
      eyebrow: 'CHAPTER 01 — BEFORE BETHLEHEM',
      title: 'THE GIFT WAS PROMISED',
      scriptureRef: 'ISAIAH 9:6',
      message: 'God’s plan of redemption was established long before Bethlehem.',
    },
    {
      id: 'manifested' as const,
      number: '02',
      eyebrow: 'CHAPTER 02 — THE WORD BECAME FLESH',
      title: 'THE GIFT WAS MANIFESTED',
      scriptureRef: 'JOHN 1:14',
      message: 'The Word became flesh. God manifested Himself in human form.',
    },
    {
      id: 'gratitude' as const,
      number: '03',
      eyebrow: 'CHAPTER 03 — THANKSGIVING',
      title: 'THE GIFT MUST BE RECEIVED WITH GRATITUDE',
      scriptureRef: 'COLOSSIANS 2:6–7',
      message:
        'Having received Christ, we must walk in Him, rooted in faith and overflowing with thanksgiving.',
    },
  ],
} as const;

export type CampaignChapterId = (typeof CAMPAIGN_COPY.chapters)[number]['id'];
export type CampaignFrameMode = 'poster' | CampaignChapterId;

export const ASSETS = {
  /** Official unmodified New Life Church circular emblem */
  logo: '/assets/logo/new-life-logo.png',
  logoOriginal: '/assets/logo/new-life-logo-original.jpg',
  /** Primary 16:9 fine-art cinematic key art — The Unspeakable Gift */
  heroKeyArt: '/assets/images/hero-unspeakable-gift.jpg',
  /** Chapter 1 — Ancient Bethlehem twilight & vast night sky */
  chapterPromised: '/assets/images/chapter-1-promised.jpg',
  /** Chapter 2 — Intimate cinematic chiaroscuro nativity */
  chapterManifested: '/assets/images/hero-unspeakable-gift.jpg',
  /** Chapter 3 — Warm golden-hour Judean olive grove dawn */
  chapterGratitude: '/assets/images/chapter-3-gratitude.jpg',
  /** Seamless 256×256 fine-art 35mm monochrome film grain tile */
  filmGrain: '/assets/images/film-grain.png',
} as const;
