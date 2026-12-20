/**
 * Design Tokens — New Life Church of Jesus Christ
 * Year-End Thanksgiving 2026: "THE UNSPEAKABLE GIFT"
 *
 * Palette: Royal Deep Burgundy / Imperial Crimson & Radiant 24K Gold
 * Official New Life Church green (#60BC67) preserved strictly inside the untouched circular logo.
 */

export const COLORS = {
  /** Official New Life Church green — preserved strictly for the official logo */
  newLifeGreen: '#60BC67',
  /** Sunlit rose-ruby specular highlight for top bevel catchlight */
  crimsonSpecular: '#DF3F5C',
  /** Lush imperial crimson upper face */
  crimsonBright: '#AD1C36',
  /** Primary royal deep burgundy body */
  crimsonMid: '#780D23',
  /** Deep royal wine lower bevel */
  crimsonDeep: '#470513',
  /** Solid 3D burgundy extrusion shadow */
  crimsonExtrude: '#260209',
  /** Warm sunlit cream outline & rim light */
  sunlightCream: '#FFF7DF',
  /** Radiant Thanksgiving morning gold */
  sunlightGold: '#FFE28A',
  /** Brushed 24k warm gold midtone */
  warmGold: '#F4B93F',
  /** Deep antique bronze-gold shadow */
  deepGold: '#B87B1E',
  /** Crisp high-contrast pure white */
  warmWhite: '#FFFFFF',
  /** Luminous soft cream-ivory for tagline */
  warmIvory: '#FFF7E6',
  /** Rich warm burgundy-velvet dark ground */
  deepVelvet: '#170B0E',
} as const;

export const TYPOGRAPHY = {
  displayBlock: "'Archivo Black', 'Montserrat', sans-serif",
  script: "'Alex Brush', 'Great Vibes', cursive",
  scriptAlt: "'Great Vibes', 'Alex Brush', cursive",
  scriptBrush: "'Kaushan Script', 'Alex Brush', cursive",
  serifItalic: "'Playfair Display', Georgia, serif",
  sans: "'Montserrat', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
} as const;

export const CANVAS = {
  width: 1920,
  height: 1080,
  masterWidth: 3840,
  masterHeight: 2160,
  safeMarginX: 96,
  safeMarginY: 54,
} as const;

export const CAMPAIGN_COPY = {
  organizationFull: 'NEW LIFE CHURCH OF JESUS CHRIST PHILIPPINES',
  heroYear: '2026',
  heroBlock: 'YEAR-END',
  heroScript: 'Thanksgiving',
  themeLabel: 'THEME',
  themeTitle: 'THE UNSPEAKABLE GIFT',
  tagline:
    '“A Celebration of His Love, A Testimony of His Grace, A Thanksgiving for His Salvation.”',
  scriptureQuote: '“Thanks be unto God for his unspeakable gift.”',
  scriptureRef: '2 CORINTHIANS 9:15 (KJV)',
  eventDate: 'DECEMBER 20, 2026',
  eventConnector: 'at',
  eventVenue: 'BALUGO, ALBUERA',
} as const;

export const ASSETS = {
  logo: '/assets/logo/new-life-logo.png',
  logoOriginal: '/assets/logo/new-life-logo-original.jpg',
  heroSunrise4k: '/assets/images/hero-thanksgiving-sunrise-4k.jpg',
  heroForest: '/assets/images/hero-landscape.jpg',
  filmGrain: '/assets/images/film-grain.png',
} as const;
