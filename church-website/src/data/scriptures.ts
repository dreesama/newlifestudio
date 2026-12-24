import { BiText } from '../context/LanguageContext';

export interface BilingualScripture {
  id: string;
  theme: BiText;
  ref: BiText;
  text: BiText;
}

/**
 * Curated parallel English (KJV) and Cebuano (OAPD) verses
 * sourced directly from the church's local Bible archives.
 */
export const BILINGUAL_SCRIPTURES: BilingualScripture[] = [
  {
    id: '2cor-5-17',
    theme: { en: 'New Life', ceb: 'Bag-ong Kinabuhi' },
    ref: { en: '2 Corinthians 5:17 (KJV)', ceb: '2 Mga Taga-Corinto 5:17' },
    text: {
      en: 'Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.',
      ceb: 'Si bisan kinsa nga anaa kang Cristo bag-o na. Wala na ang iyang daan nga pagkatawo, kay bag-o na siya.',
    },
  },
  {
    id: 'john-10-10',
    theme: { en: 'Abundant Life', ceb: 'Madagayaong Kinabuhi' },
    ref: { en: 'John 10:10 (KJV)', ceb: 'Juan 10:10' },
    text: {
      en: 'I am come that they might have life, and that they might have it more abundantly.',
      ceb: 'Apan mianhi ako dinhi sa kalibotan aron mahatagan ko ang mga tawo sa kinabuhi nga madagayaon.',
    },
  },
  {
    id: 'psalm-100-4',
    theme: { en: 'Worship', ceb: 'Pagdayeg' },
    ref: { en: 'Psalm 100:4 (KJV)', ceb: 'Mga Salmo 100:4' },
    text: {
      en: 'Enter into his gates with thanksgiving, and into his courts with praise: be thankful unto him, and bless his name.',
      ceb: 'Sulod kamo sa iyang Templo uban ang pagdayeg ug pagpasalamat. Dayega ninyo siya ug pasalamati.',
    },
  },
  {
    id: 'acts-2-38',
    theme: { en: 'Salvation', ceb: 'Kaluwasan' },
    ref: { en: 'Acts 2:38 (KJV)', ceb: 'Mga Buhat 2:38' },
    text: {
      en: 'Then Peter said unto them, Repent, and be baptized every one of you in the name of Jesus Christ for the remission of sins, and ye shall receive the gift of the Holy Ghost.',
      ceb: 'Miingon si Pedro kanila, "Ang tagsa-tagsa kaninyo maghinulsol sa inyong mga sala ug magpabautismo sa ngalan ni Jesu-Cristo, ug mapasaylo ang inyong mga sala ug madawat ninyo ang gasa sa Dios nga mao ang Espiritu Santo."',
    },
  },
  {
    id: 'jer-29-11',
    theme: { en: 'Hope', ceb: 'Paglaom' },
    ref: { en: 'Jeremiah 29:11 (KJV)', ceb: 'Jeremias 29:11' },
    text: {
      en: 'For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.',
      ceb: 'Nasayod ako sa akong mga plano alang kaninyo nga plano alang sa inyong kaayohan ug dili sa kaalaotan, plano sa paghatag kaninyog paglaom ug maayong kaugmaon.',
    },
  },
  {
    id: 'isa-40-31',
    theme: { en: 'Renewal', ceb: 'Bag-ong Kusog' },
    ref: { en: 'Isaiah 40:31 (KJV)', ceb: 'Isaias 40:31' },
    text: {
      en: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.',
      ceb: 'Apan ang mga nagsalig sa Ginoo makaangkon pag-usab ug kusog. Mahisama sila sa naglupad nga agila; kon managan sila dili sila kapoyon; kon manglakaw sila dili sila maluya.',
    },
  },
  {
    id: 'col-2-6-7',
    theme: { en: 'Growth', ceb: 'Pagtubo' },
    ref: { en: 'Colossians 2:6–7 (KJV)', ceb: 'Mga Taga-Colosas 2:6–7' },
    text: {
      en: 'As ye have therefore received Christ Jesus the Lord, so walk ye in him: Rooted and built up in him, and stablished in the faith, as ye have been taught, abounding therein with thanksgiving.',
      ceb: 'Tungod kay giila na ninyo si Cristo Jesus ingon nga Ginoo, padayon kamo diha kaniya. Panggamot kamo kaniya ug pagtubo. Pagmalig-on kamo diha sa pagtuo nga gitudlo kaninyo, ug pagpasalamat usab kamo kanunay sa Dios.',
    },
  },
  {
    id: '2cor-9-7',
    theme: { en: 'Generosity', ceb: 'Kamanggihatagon' },
    ref: { en: '2 Corinthians 9:7 (KJV)', ceb: '2 Mga Taga-Corinto 9:7' },
    text: {
      en: 'Every man according as he purposeth in his heart, so let him give; not grudgingly, or of necessity: for God loveth a cheerful giver.',
      ceb: 'Ang matag-usa kinahanglan mohatag sa kinasing-kasing gayod; dili nga mapugos lang o bug-at sa buot, kay gihigugma sa Dios ang mga naghatag nga malipayon.',
    },
  },
  {
    id: 'matt-11-28',
    theme: { en: 'Rest', ceb: 'Pahulay' },
    ref: { en: 'Matthew 11:28 (KJV)', ceb: 'Mateo 11:28' },
    text: {
      en: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.',
      ceb: 'Duol kamo kanako, kamong tanan nga gikapoyan ug gibug-atan, ug papahulayon ko kamo.',
    },
  },
  {
    id: 'phil-4-6-7',
    theme: { en: 'Peace', ceb: 'Kalinaw' },
    ref: { en: 'Philippians 4:6–7 (KJV)', ceb: 'Mga Taga-Filipos 4:6–7' },
    text: {
      en: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.',
      ceb: 'Ayaw kamo kabalaka sa bisan unsa, pangayoa hinuon sa Dios ang inyong mga gikinahanglan pinaagi sa pag-ampo nga adunay pagpasalamat. Ug hatagan kamo sa Dios ug kalinaw diha sa inyong kasing-kasing ug huna-huna.',
    },
  },
];
