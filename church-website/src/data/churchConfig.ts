import { BiText } from '../context/LanguageContext';

export interface LeaderProfile {
  id: string;
  name: string;
  role: BiText;
  tier: 'bishop' | 'pastor';
  bio: BiText;
}

export interface BeliefItem {
  id: string;
  number: string;
  title: BiText;
  summary: BiText;
  references: string[];
}

export interface MinistryItem {
  id: string;
  slotId: string;
  category: 'nextgen' | 'family' | 'worship' | 'community';
  name: BiText;
  tagline: BiText;
  description: BiText;
  schedule: BiText;
  defaultImage: string;
}

export interface PhotoSlotDef {
  id: string;
  label: string;
  defaultSrc: string;
  defaultAlt: string;
  defaultCaption: string;
}

export const PHOTO_SLOTS: Record<string, PhotoSlotDef> = {
  heroWorship: {
    id: 'heroWorship',
    label: 'Hero — Sunday Worship Stage',
    defaultSrc: '/assets/church/worship-stage.jpg',
    defaultAlt: 'Worship leaders singing beside the New Life Church pulpit',
    defaultCaption: 'Sunday Worship · New Life Church of Jesus Christ Philippines',
  },
  churchExterior: {
    id: 'churchExterior',
    label: 'Sanctuary Exterior Building',
    defaultSrc: '/assets/church/church-exterior.jpg',
    defaultAlt: 'New Life Church of Jesus Christ Philippines sanctuary exterior',
    defaultCaption: 'Our Church Home · Welcome Through Our Doors',
  },
  worshipPulpit: {
    id: 'worshipPulpit',
    label: 'Praise & Pulpit Close-Up',
    defaultSrc: '/assets/church/worship-pulpit.jpg',
    defaultAlt: 'Worship leader praying and singing behind the New Life pulpit',
    defaultCaption: 'Lifting Up the Name of Jesus',
  },
  congregation: {
    id: 'congregation',
    label: 'Full Congregation Gathering',
    defaultSrc: '/assets/church/sanctuary-gathering.jpg',
    defaultAlt: 'Congregation gathered together inside the main sanctuary',
    defaultCaption: 'One Church Family Together',
  },
  kidsMinistry: {
    id: 'kidsMinistry',
    label: 'New Life Kids & Teachers',
    defaultSrc: '/assets/church/kids-teachers.jpg',
    defaultAlt: 'New Life Kids and Sunday School teachers smiling together',
    defaultCaption: '#newlifekids · Raising the Next Generation',
  },
  youthPortrait: {
    id: 'youthPortrait',
    label: 'Youth & Young Adults',
    defaultSrc: '/assets/church/youth-portrait.jpg',
    defaultAlt: 'Smiling youth members in Sunday attire inside the sanctuary',
    defaultCaption: 'Next Generation Faith & Fellowship',
  },
  fellowshipHall: {
    id: 'fellowshipHall',
    label: 'Fellowship & Hospitality',
    defaultSrc: '/assets/church/fellowship-coffee.jpg',
    defaultAlt: 'Church members sharing coffee and fellowship after service',
    defaultCaption: 'Warm Fellowship Around the Table',
  },
  communityHall: {
    id: 'communityHall',
    label: 'Community Life',
    defaultSrc: '/assets/church/community-hall.jpg',
    defaultAlt: 'Families and neighbors gathered in the church hall',
    defaultCaption: 'Life Together in Christ',
  },
};

export const ADMIN_PHOTO_SLOT_LIST: PhotoSlotDef[] = [
  PHOTO_SLOTS.heroWorship,
  PHOTO_SLOTS.churchExterior,
  PHOTO_SLOTS.congregation,
  PHOTO_SLOTS.kidsMinistry,
  PHOTO_SLOTS.youthPortrait,
  PHOTO_SLOTS.fellowshipHall,
];

export const CHURCH_CONFIG = {
  name: {
    en: 'New Life Church of Jesus Christ',
    ceb: 'New Life Church of Jesus Christ',
  },
  country: {
    en: 'Philippines',
    ceb: 'Pilipinas',
  },
  motto: {
    en: 'You belong here.',
    ceb: 'Giabi-abi ka dinhi.',
  },
  logo: '/assets/logo/new-life-logo.png',
  hashtag: '#nlcjcph',
  location: {
    address: 'Barangay Balugo, Albuera, Leyte, Philippines 6542',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Balugo+Albuera+Leyte+Philippines',
    googleMapsEmbedUrl:
      'https://maps.google.com/maps?q=Balugo,+Albuera,+Leyte,+Philippines&t=&z=14&ie=UTF8&iwloc=&output=embed',
    directionsNote: {
      en: 'Located along the coastal highway south of Ormoc City in Barangay Balugo, Albuera, Leyte. Look for our bright yellow-and-green gabled church building.',
      ceb: 'Nahimutang daplin sa dalan habagatan gikan sa Ormoc City sa Barangay Balugo, Albuera, Leyte. Pangitaa ang among dalag-ug-berde nga simbahan.',
    },
  },
  social: {
    facebook: 'https://www.facebook.com/nlcjcp.org',
    facebookHandle: '@nlcjcp.org',
    phone: '0906 444 5610',
    email: 'hello@nlcjcp.org',
  },
  leaders: [
    {
      id: 'bishop-eldeflor',
      name: 'Bishop Eldeflor A. Amores',
      role: { en: 'Bishop', ceb: 'Obispo' },
      tier: 'bishop',
      bio: {
        en: 'Providing apostolic oversight, spiritual covering, and faithful teaching to New Life Church of Jesus Christ Philippines.',
        ceb: 'Naghatag og espirituhanong pagbantay, kaalam, ug matinud-anong pagtudlo sa New Life Church of Jesus Christ Philippines.',
      },
    },
    {
      id: 'pastor-aldrick',
      name: 'Pastor Aldrick John D. Amores',
      role: { en: 'Pastor', ceb: 'Pastor' },
      tier: 'pastor',
      bio: {
        en: 'Preaching the Gospel of Jesus Christ, discipling believers, and leading our church family in worship and growth.',
        ceb: 'Nagasangyaw sa Maayong Balita ni Jesu-Kristo, nagmatuto sa mga magtutuo, ug nagagiya sa pagdayeg ug pagtubo.',
      },
    },
    {
      id: 'pastor-mario',
      name: 'Pastor Mario Donato Geraldo',
      role: { en: 'Pastor', ceb: 'Pastor' },
      tier: 'pastor',
      bio: {
        en: 'Shepherding families, guiding fellowship, and caring for our congregation and surrounding community.',
        ceb: 'Nag-atiman sa mga pamilya, nagagiya sa panaghigalaay, ug nag-alagad sa kongregasyon ug komunidad.',
      },
    },
  ] as LeaderProfile[],
  teamRoles: [
    { en: 'Worship & Music Team', ceb: 'Grupo sa Pagdayeg ug Musika' },
    { en: 'New Life Kids Teachers', ceb: 'Mga Magtutudlo sa New Life Kids' },
    { en: 'Youth & Young Adults', ceb: 'Kabatan-onan ug Young Adults' },
    { en: 'Hospitality & Media Team', ceb: 'Pag-abiabi ug Media Team' },
  ],
  values: [
    {
      number: '01',
      title: { en: 'All People Matter', ceb: 'Ang Tanan Bililhon' },
      body: {
        en: 'Every generation and background has a place at the table. We are one multi-generational church family in Christ.',
        ceb: 'Matag henerasyon ug kahimtang adunay dapit sa lamesa. Usa kita ka pamilya diha kang Kristo.',
      },
    },
    {
      number: '02',
      title: { en: 'Wholehearted Worship', ceb: 'Kinasing-kasing nga Pagdayeg' },
      body: {
        en: 'God deserves our very best—in how we sing, preach the Word, welcome guests, and serve one another.',
        ceb: 'Takos ang Dios sa labing maayo—sa atong pagkanta, pagtudlo sa Pulong, ug pag-abiabi sa mga bisita.',
      },
    },
    {
      number: '03',
      title: { en: 'Strong Families', ceb: 'Lig-on nga Pamilya' },
      body: {
        en: 'Healthy churches grow out of loving homes. We walk with parents, children, and youth through every season.',
        ceb: 'Ang lig-on nga simbahan nagagikan sa mahigugmaong panimalay. Kauban kita sa matag yugto sa kinabuhi.',
      },
    },
    {
      number: '04',
      title: { en: 'Open Hands', ceb: 'Bukas nga Kamot' },
      body: {
        en: 'We give generously of our time, prayer, and resources so neighbors experience the tangible love of Jesus.',
        ceb: 'Malipayon kitang nagapaambit sa atong panahon, pag-ampo, ug tabang aron masinati ang gugma ni Jesus.',
      },
    },
  ],
  beliefs: [
    {
      id: 'god',
      number: '01',
      title: { en: 'One True God', ceb: 'Usa ka Tinuod nga Dios' },
      summary: {
        en: 'We believe in one indivisible, eternal God—Creator of all things—who manifested Himself in flesh as Jesus Christ.',
        ceb: 'Nagtuo kita sa usa lamang ka walay kataposang Dios—Magbubuhat sa tanan—nga nagpakita sa unod ingon nga si Jesu-Kristo.',
      },
      references: ['Deuteronomy 6:4', '1 Timothy 3:16', 'Colossians 2:9'],
    },
    {
      id: 'scripture',
      number: '02',
      title: { en: 'The Holy Bible', ceb: 'Ang Balaang Bibliya' },
      summary: {
        en: 'The Scriptures are the inspired, infallible Word of God and our final authority for faith and daily life.',
        ceb: 'Ang Kasulatan mao ang dinasig ug dili masayop nga Pulong sa Dios ug ang labaw nga giya sa pagtuo ug kinabuhi.',
      },
      references: ['2 Timothy 3:16–17', 'Psalm 119:105'],
    },
    {
      id: 'salvation',
      number: '03',
      title: { en: 'Salvation & New Birth', ceb: 'Kaluwasan ug Bag-ong Pagkatawo' },
      summary: {
        en: 'Salvation is by grace through faith—obeying the Gospel through repentance, water baptism in the name of Jesus Christ, and receiving the gift of the Holy Spirit.',
        ceb: 'Ang kaluwasan pinaagi sa grasya ug pagtuo—paghinulsol, bautismo sa tubig sa ngalan ni Jesu-Kristo, ug pagdawat sa Espiritu Santo.',
      },
      references: ['Acts 2:38', 'John 3:5', 'Ephesians 2:8–9'],
    },
    {
      id: 'spirit',
      number: '04',
      title: { en: 'Life in the Spirit', ceb: 'Kinabuhi sa Espiritu' },
      summary: {
        en: 'The Holy Spirit empowers believers today to live in holiness, compassion, spiritual gifts, and steadfast hope until Christ returns.',
        ceb: 'Ang Espiritu Santo nagahatag og gahom sa mga magtutuo karon alang sa balaan nga kinabuhi, kaluoy, ug paglaom hangtod sa pagbalik ni Kristo.',
      },
      references: ['Acts 1:8', 'Galatians 5:22–23', 'Titus 2:13'],
    },
  ] as BeliefItem[],
  ministries: [
    {
      id: 'worship',
      slotId: 'heroWorship',
      category: 'worship',
      name: { en: 'Worship & Music', ceb: 'Pagdayeg ug Musika' },
      tagline: { en: 'Vocals · Live Instruments · Media', ceb: 'Kanta · Instrumento · Media' },
      description: {
        en: 'Leading our congregation in heartfelt Cebuano and English praise with vocalists, live woodwinds, strings, and livestream production.',
        ceb: 'Nagagiya sa kongregasyon sa kinasing-kasing nga pagdayeg uban sa mga mang-aawit, instrumento, ug livestream team.',
      },
      schedule: { en: 'Sundays 9:00 AM & Weekly Practice', ceb: 'Domingo 9:00 AM ug Praktis' },
      defaultImage: '/assets/church/worship-stage.jpg',
    },
    {
      id: 'kids',
      slotId: 'kidsMinistry',
      category: 'nextgen',
      name: { en: 'New Life Kids', ceb: 'New Life Kids' },
      tagline: { en: '#newlifekids · Sunday School', ceb: '#newlifekids · Mga Bata' },
      description: {
        en: 'Dedicated teachers guiding children through Bible stories, songs, and joyful fellowship every Sunday morning.',
        ceb: 'Matinud-anong mga magtutudlo nga nagagiya sa kabataan sa mga estorya sa Bibliya, awit, ug panaghigalaay.',
      },
      schedule: { en: 'Sundays · 9:00 AM', ceb: 'Matag Domingo · 9:00 AM' },
      defaultImage: '/assets/church/kids-teachers.jpg',
    },
    {
      id: 'youth',
      slotId: 'youthPortrait',
      category: 'nextgen',
      name: { en: 'Youth & Young Adults', ceb: 'Kabatan-onan' },
      tagline: { en: 'Discipleship & Fellowship', ceb: 'Pagtubo ug Panaghigalaay' },
      description: {
        en: 'A strong community for students and young adults growing in Scripture, purpose, and lifelong Christian friendship.',
        ceb: 'Lig-on nga katilingban alang sa mga estudyante ug batan-on nga nagatubo sa Pulong ug panaghigalaay.',
      },
      schedule: { en: 'Weekly Youth Gatherings', ceb: 'Senemanang Tigom sa Kabatan-onan' },
      defaultImage: '/assets/church/youth-portrait.jpg',
    },
    {
      id: 'fellowship',
      slotId: 'fellowshipHall',
      category: 'family',
      name: { en: 'Family & Hospitality', ceb: 'Pamilya ug Pag-abiabi' },
      tagline: { en: 'Welcome · Meals · Care', ceb: 'Pag-abiabi · Panagsalo' },
      description: {
        en: 'Welcoming first-time guests, serving coffee and fellowship meals, and caring for households across our congregation.',
        ceb: 'Mainitong pag-abiabi sa mga bisita, panagsalo human sa pagsimba, ug pag-atiman sa mga pamilya.',
      },
      schedule: { en: 'Every Sunday & Midweek', ceb: 'Matag Domingo ug Miyerkules' },
      defaultImage: '/assets/church/fellowship-coffee.jpg',
    },
    {
      id: 'outreach',
      slotId: 'congregation',
      category: 'community',
      name: { en: 'Community Care & Outreach', ceb: 'Pag-alagad sa Komunidad' },
      tagline: { en: 'Compassion in Action', ceb: 'Gugma nga May Buhat' },
      description: {
        en: 'Sharing practical help, Thanksgiving gift packages, prayer, and encouragement with neighbors and families in need.',
        ceb: 'Pagpaambit og praktikal nga tabang, pag-ampo, ug pagdasig sa mga silingan ug pamilyang nanginahanglan.',
      },
      schedule: { en: 'Monthly & Seasonal Drives', ceb: 'Binulan ug Espesyal nga Outreach' },
      defaultImage: '/assets/church/sanctuary-gathering.jpg',
    },
  ] as MinistryItem[],
  messages: [
    {
      id: 'msg-1',
      title: { en: 'Sunday Divine Worship', ceb: 'Pagsimba sa Domingo' },
      speaker: 'Pastor Aldrick John D. Amores',
      tag: 'Sunday Service',
      scripture: '2 Corinthians 5:17',
      image: '/assets/church/worship-pulpit.jpg',
      summary: {
        en: 'Watch our weekly Sunday worship, live music, and Bible preaching streamed directly on our official Facebook page.',
        ceb: 'Tan-awa ang among senemanang pagsimba, live nga musika, ug pagsangyaw sa Pulong sa among Facebook page.',
      },
    },
    {
      id: 'msg-2',
      title: { en: 'Midweek Evangelistic Worship', ceb: 'Midweek nga Pagsimba sa Gabii' },
      speaker: 'Bishop Eldeflor A. Amores & Pastors',
      tag: 'Wednesday Night',
      scripture: 'Acts 2:38',
      image: '/assets/church/worship-stage.jpg',
      summary: {
        en: 'Evening Scripture teaching, heartfelt prayer, and spiritual renewal every Wednesday night.',
        ceb: 'Pagtulon-an sa Kasulatan, kinasing-kasing nga pag-ampo, ug espirituhanong kalig-on matag Miyerkules sa gabii.',
      },
    },
    {
      id: 'msg-3',
      title: { en: 'Thanksgiving & Community Highlights', ceb: 'Mga Higayon sa Pasalamat' },
      speaker: 'Pastor Mario Donato Geraldo',
      tag: 'Church Family',
      scripture: 'Psalm 100:4',
      image: '/assets/church/community-hall.jpg',
      summary: {
        en: 'Celebrate testimonies, #newlifekids presentations, and joyful fellowship moments from our recent gatherings.',
        ceb: 'Sauloga ang mga testimonya, pasundayag sa #newlifekids, ug malipayong panaghigalaay sa simbahan.',
      },
    },
  ],
} as const;
