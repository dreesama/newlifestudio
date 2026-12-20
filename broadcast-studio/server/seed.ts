import fs from 'node:fs';
import path from 'node:path';
import {
  addLog,
  addRundownSegment,
  createGraphicTemplate,
  createMediaAsset,
  createPresentation,
  createSavedScripture,
  createService,
  createSong,
  db,
  DATA_DIR,
  importFullBibleJsonIfNeeded,
  importScriptureVerses,
  MEDIA_DIR,
  PRESENTATIONS_DIR,
} from './db.js';

/**
 * Seeds initial Year-End Thanksgiving 2026 service data, public-domain hymns,
 * real verbatim KJV passages for the service, graphics templates, and local church media.
 * Runs idempotently only when tables are empty.
 */
export function seedInitialData(): void {
  const serviceCount = (db.prepare('SELECT COUNT(*) as c FROM services').get() as { c: number }).c;
  const songCount = (db.prepare('SELECT COUNT(*) as c FROM songs').get() as { c: number }).c;
  const graphicCount = (db.prepare('SELECT COUNT(*) as c FROM graphics_templates').get() as { c: number }).c;
  const scriptureCount = (db.prepare('SELECT COUNT(*) as c FROM scripture_verses').get() as { c: number }).c;
  const mediaCount = (db.prepare('SELECT COUNT(*) as c FROM media_assets').get() as { c: number }).c;
  const presCount = (db.prepare('SELECT COUNT(*) as c FROM presentations').get() as { c: number }).c;

  // 1. Seed Media Assets (copied from the church's official Thanksgiving 2026 project)
  if (mediaCount === 0) {
    const preseededMedia = [
      {
        name: 'Thanksgiving Sunrise 4K Background',
        filename: 'thanksgiving-sunrise.jpg',
        category: 'background' as const,
        folder: 'Year-End Thanksgiving 2026',
        mimeType: 'image/jpeg',
      },
      {
        name: 'The Unspeakable Gift Background',
        filename: 'unspeakable-gift-bg.jpg',
        category: 'background' as const,
        folder: 'Year-End Thanksgiving 2026',
        mimeType: 'image/jpeg',
      },
    ];
    for (const item of preseededMedia) {
      const fullPath = path.join(MEDIA_DIR, item.filename);
      if (fs.existsSync(fullPath)) {
        const stat = fs.statSync(fullPath);
        createMediaAsset({
          name: item.name,
          originalName: item.filename,
          filename: item.filename,
          fileUrl: `/media/files/${item.filename}`,
          mimeType: item.mimeType,
          category: item.category,
          folder: item.folder,
          fileSize: stat.size,
        });
      }
    }
  }

  // 2. Seed sample exported Thanksgiving cover PDF (actual preaching slides come from Canva)
  if (presCount === 0) {
    const samplePdf = path.join(PRESENTATIONS_DIR, 'thanksgiving-2026-sample.pdf');
    if (fs.existsSync(samplePdf)) {
      const stat = fs.statSync(samplePdf);
      createPresentation({
        title: 'Year-End Thanksgiving 2026 — Cover Graphic (Test PDF)',
        filename: 'thanksgiving-2026-sample.pdf',
        fileUrl: '/media/presentations/thanksgiving-2026-sample.pdf',
        pageCount: 1,
        fileSize: stat.size,
      });
    }
  }

  // 3. Seed verbatim KJV verses used in the Year-End Thanksgiving Service
  if (scriptureCount === 0) {
    importScriptureVerses([
      {
        translation: 'KJV',
        book: '2 Corinthians',
        chapter: 9,
        verse: 15,
        text: 'Thanks be unto God for his unspeakable gift.',
      },
      {
        translation: 'KJV',
        book: 'Isaiah',
        chapter: 9,
        verse: 6,
        text: 'For unto us a child is born, unto us a son is given: and the government shall be upon his shoulder: and his name shall be called Wonderful, Counsellor, The mighty God, The everlasting Father, The Prince of Peace.',
      },
      {
        translation: 'KJV',
        book: 'John',
        chapter: 1,
        verse: 14,
        text: 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.',
      },
      {
        translation: 'KJV',
        book: 'Colossians',
        chapter: 2,
        verse: 6,
        text: 'As ye have therefore received Christ Jesus the Lord, so walk ye in him:',
      },
      {
        translation: 'KJV',
        book: 'Colossians',
        chapter: 2,
        verse: 7,
        text: 'Rooted and built up in him, and stablished in the faith, as ye have been taught, abounding therein with thanksgiving.',
      },
      {
        translation: 'KJV',
        book: 'Psalms',
        chapter: 100,
        verse: 1,
        text: 'Make a joyful noise unto the LORD, all ye lands.',
      },
      {
        translation: 'KJV',
        book: 'Psalms',
        chapter: 100,
        verse: 2,
        text: 'Serve the LORD with gladness: come before his presence with singing.',
      },
      {
        translation: 'KJV',
        book: 'Psalms',
        chapter: 100,
        verse: 3,
        text: 'Know ye that the LORD he is God: it is he that hath made us, and not we ourselves; we are his people, and the sheep of his pasture.',
      },
      {
        translation: 'KJV',
        book: 'Psalms',
        chapter: 100,
        verse: 4,
        text: 'Enter into his gates with thanksgiving, and into his courts with praise: be thankful unto him, and bless his name.',
      },
      {
        translation: 'KJV',
        book: 'Psalms',
        chapter: 100,
        verse: 5,
        text: 'For the LORD is good; his mercy is everlasting; and his truth endureth to all generations.',
      },
      {
        translation: 'KJV',
        book: 'Psalms',
        chapter: 107,
        verse: 1,
        text: 'O give thanks unto the LORD, for he is good: for his mercy endureth for ever.',
      },
      {
        translation: 'KJV',
        book: '1 Thessalonians',
        chapter: 5,
        verse: 18,
        text: 'In every thing give thanks: for this is the will of God in Christ Jesus concerning you.',
      },
    ]);

    createSavedScripture({
      reference: '2 Corinthians 9:15',
      book: '2 Corinthians',
      chapter: 9,
      verseRange: '15',
      translation: 'KJV',
      text: 'Thanks be unto God for his unspeakable gift.',
      displayMode: 'fullscreen',
    });
    createSavedScripture({
      reference: 'Isaiah 9:6',
      book: 'Isaiah',
      chapter: 9,
      verseRange: '6',
      translation: 'KJV',
      text: 'For unto us a child is born, unto us a son is given: and the government shall be upon his shoulder: and his name shall be called Wonderful, Counsellor, The mighty God, The everlasting Father, The Prince of Peace.',
      displayMode: 'lower-third',
    });
    createSavedScripture({
      reference: 'John 1:14',
      book: 'John',
      chapter: 1,
      verseRange: '14',
      translation: 'KJV',
      text: 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.',
      displayMode: 'lower-third',
    });
    createSavedScripture({
      reference: 'Colossians 2:6–7',
      book: 'Colossians',
      chapter: 2,
      verseRange: '6-7',
      translation: 'KJV',
      text: 'As ye have therefore received Christ Jesus the Lord, so walk ye in him: Rooted and built up in him, and stablished in the faith, as ye have been taught, abounding therein with thanksgiving.',
      displayMode: 'lower-third',
    });
  }

  // 4. Seed Classic Public-Domain Worship Hymns for immediate 2-line livestream testing
  let firstSongId: number | null = null;
  if (songCount === 0) {
    const s1 = createSong({
      title: 'Now Thank We All Our God',
      artist: 'Martin Rinkart (Public Domain)',
      keySignature: 'F Major',
      tempo: '92 BPM',
      tags: 'thanksgiving, hymn, opening',
      sections: [
        {
          id: 'nt-v1',
          type: 'Verse',
          label: 'Verse 1',
          lyrics:
            'Now thank we all our God\nWith heart and hands and voices\nWho wondrous things has done\nIn whom His world rejoices\nWho from our mothers’ arms\nHas blessed us on our way\nWith countless gifts of love\nAnd still is ours today',
        },
        {
          id: 'nt-v2',
          type: 'Verse',
          label: 'Verse 2',
          lyrics:
            'O may this bounteous God\nThrough all our life be near us\nWith ever joyful hearts\nAnd blessed peace to cheer us\nAnd keep us in His grace\nAnd guide us when perplexed\nAnd free us from all ills\nIn this world and the next',
        },
        {
          id: 'nt-v3',
          type: 'Verse',
          label: 'Verse 3',
          lyrics:
            'All praise and thanks to God\nThe Father now be given\nThe Son, and Him who reigns\nWith Them in highest heaven\nThe one eternal God\nWhom earth and heaven adore\nFor thus it was, is now\nAnd shall be evermore',
        },
      ],
    });
    firstSongId = s1.id;

    createSong({
      title: 'Amazing Grace',
      artist: 'John Newton (Public Domain)',
      keySignature: 'G Major',
      tempo: '76 BPM',
      tags: 'grace, thanksgiving, classic',
      sections: [
        {
          id: 'ag-v1',
          type: 'Verse',
          label: 'Verse 1',
          lyrics:
            'Amazing grace, how sweet the sound\nThat saved a wretch like me\nI once was lost, but now am found\nWas blind, but now I see',
        },
        {
          id: 'ag-v2',
          type: 'Verse',
          label: 'Verse 2',
          lyrics:
            '’Twas grace that taught my heart to fear\nAnd grace my fears relieved\nHow precious did that grace appear\nThe hour I first believed',
        },
        {
          id: 'ag-v3',
          type: 'Verse',
          label: 'Verse 3',
          lyrics:
            'Through many dangers, toils and snares\nI have already come\n’Tis grace hath brought me safe thus far\nAnd grace will lead me home',
        },
        {
          id: 'ag-v4',
          type: 'Verse',
          label: 'Verse 4',
          lyrics:
            'When we’ve been there ten thousand years\nBright shining as the sun\nWe’ve no less days to sing God’s praise\nThan when we’d first begun',
        },
      ],
    });

    createSong({
      title: 'Doxology (Praise God, From Whom All Blessings Flow)',
      artist: 'Thomas Ken (Public Domain)',
      keySignature: 'G Major',
      tempo: '84 BPM',
      tags: 'doxology, offering, thanksgiving',
      sections: [
        {
          id: 'dox-1',
          type: 'Chorus',
          label: 'Doxology',
          lyrics:
            'Praise God, from whom all blessings flow\nPraise Him, all creatures here below\nPraise Him above, ye heavenly host\nPraise Father, Son, and Holy Ghost\nAmen',
        },
      ],
    });
  }

  // 5. Seed Reusable New Life Church Graphics Templates
  const graphicIds: Record<string, number> = {};
  if (graphicCount === 0) {
    const bgSunrise = fs.existsSync(path.join(MEDIA_DIR, 'thanksgiving-sunrise.jpg'))
      ? '/media/files/thanksgiving-sunrise.jpg'
      : null;
    const bgGift = fs.existsSync(path.join(MEDIA_DIR, 'unspeakable-gift-bg.jpg'))
      ? '/media/files/unspeakable-gift-bg.jpg'
      : null;

    const welcome = createGraphicTemplate({
      name: 'Welcome — Year-End Thanksgiving',
      type: 'welcome',
      fields: {
        churchName: 'NEW LIFE CHURCH OF JESUS CHRIST',
        eventName: 'YEAR-END THANKSGIVING 2026',
        sermonTitle: 'THE UNSPEAKABLE GIFT',
        tagline: 'A Celebration of His Love, A Testimony of His Grace, A Thanksgiving for His Salvation.',
        scriptureReference: '2 Corinthians 9:15 (KJV)',
        eventDate: 'December 20, 2026 • Balugo, Albuera',
      },
      backgroundUrl: bgSunrise,
      transition: 'curtain-wipe',
    });
    graphicIds.welcome = welcome.id;

    const opening = createGraphicTemplate({
      name: 'Service Opening — The Unspeakable Gift',
      type: 'opening',
      fields: {
        churchName: 'NEW LIFE CHURCH OF JESUS CHRIST',
        eventName: '2026 YEAR-END THANKSGIVING',
        sermonTitle: 'THE UNSPEAKABLE GIFT',
        tagline: 'A Celebration of His Love, A Testimony of His Grace, A Thanksgiving for His Salvation.',
        scriptureReference: '“Thanks be unto God for his unspeakable gift.” — 2 Corinthians 9:15 KJV',
      },
      backgroundUrl: bgGift,
      transition: 'curtain-wipe',
    });
    graphicIds.opening = opening.id;

    const announcement = createGraphicTemplate({
      name: 'Church Announcements',
      type: 'announcement',
      fields: {
        announcementTitle: 'YEAR-END THANKSGIVING FELLOWSHIP',
        announcementDescription:
          'Stay with us after the closing benediction for our church family thanksgiving fellowship and testimonies of God’s faithfulness throughout 2026.',
        eventDate: 'Immediately Following Today’s Service',
        eventName: 'New Life Church Announcements',
      },
      backgroundUrl: bgSunrise,
      transition: 'dissolve',
    });
    graphicIds.announcement = announcement.id;

    const speaker = createGraphicTemplate({
      name: 'Speaker Introduction — Lower Third',
      type: 'speaker',
      fields: {
        speakerName: 'Pastor / Guest Speaker',
        speakerTitle: 'New Life Church of Jesus Christ',
        sermonTitle: 'The Unspeakable Gift',
      },
      backgroundUrl: null,
      transition: 'fade',
    });
    graphicIds.speaker = speaker.id;

    createGraphicTemplate({
      name: 'Broadcast Lower Third',
      type: 'lower-third',
      fields: {
        speakerName: 'YEAR-END THANKSGIVING 2026',
        speakerTitle: 'New Life Church of Jesus Christ • 2 Corinthians 9:15',
      },
      backgroundUrl: null,
      transition: 'fade',
    });

    const sermon1 = createGraphicTemplate({
      name: 'Message 1 — Gift Was Promised',
      type: 'sermon-title',
      fields: {
        eventName: 'THE UNSPEAKABLE GIFT • MESSAGE 1',
        sermonTitle: 'Gift Was Promised',
        scriptureReference: 'Isaiah 9:6 (KJV)',
        speakerName: 'Year-End Thanksgiving Service',
      },
      backgroundUrl: bgGift,
      transition: 'split-shutter',
    });
    graphicIds.sermon1 = sermon1.id;

    createGraphicTemplate({
      name: 'Message 2 — Gift Was Manifested',
      type: 'sermon-title',
      fields: {
        eventName: 'THE UNSPEAKABLE GIFT • MESSAGE 2',
        sermonTitle: 'Gift Was Manifested',
        scriptureReference: 'John 1:14 (KJV)',
        speakerName: 'Year-End Thanksgiving Service',
      },
      backgroundUrl: bgGift,
      transition: 'split-shutter',
    });

    createGraphicTemplate({
      name: 'Message 3 — Gift Must Be Received With Gratitude',
      type: 'sermon-title',
      fields: {
        eventName: 'THE UNSPEAKABLE GIFT • MESSAGE 3',
        sermonTitle: 'Gift Must Be Received With Gratitude',
        scriptureReference: 'Colossians 2:6–7 (KJV)',
        speakerName: 'Year-End Thanksgiving Service',
      },
      backgroundUrl: bgGift,
      transition: 'split-shutter',
    });

    createGraphicTemplate({
      name: 'Tithes & Thanksgiving Offering',
      type: 'offering',
      fields: {
        announcementTitle: 'TITHES & THANKSGIVING OFFERING',
        announcementDescription:
          '“Every man according as he purposeth in his heart, so let him give; not grudgingly, or of necessity: for God loveth a cheerful giver.”',
        scriptureReference: '2 Corinthians 9:7 (KJV)',
        eventName: 'Giving in Gratitude',
      },
      backgroundUrl: bgSunrise,
      transition: 'fade',
    });

    const closing = createGraphicTemplate({
      name: 'Closing & Benediction',
      type: 'closing',
      fields: {
        churchName: 'NEW LIFE CHURCH OF JESUS CHRIST',
        eventName: 'GOD BLESS YOU & HAPPY THANKSGIVING',
        tagline: 'Thank you for worshipping with us. May the grace of our Lord Jesus Christ be with you all.',
        scriptureReference: '2 Corinthians 9:15 (KJV)',
      },
      backgroundUrl: bgSunrise,
      transition: 'ribbon-sweep',
    });
    graphicIds.closing = closing.id;

    createGraphicTemplate({
      name: 'Full-Screen Theme Message',
      type: 'message',
      fields: {
        announcementTitle: 'THE UNSPEAKABLE GIFT',
        announcementDescription: 'Thanks be unto God for his unspeakable gift.',
        scriptureReference: '2 Corinthians 9:15 (KJV)',
      },
      backgroundUrl: bgGift,
      transition: 'dissolve',
    });
  }

  // 6. Seed Year-End Thanksgiving Service Rundown
  if (serviceCount === 0) {
    const svc = createService({
      title: 'NEW LIFE YEAR-END THANKSGIVING',
      subtitle: 'New Life Church of Jesus Christ — Balugo, Albuera',
      serviceDate: '2026-12-20',
      theme: 'THE UNSPEAKABLE GIFT — A Celebration of His Love, A Testimony of His Grace, A Thanksgiving for His Salvation.',
      scripture: '2 Corinthians 9:15 (KJV)',
    });

    addRundownSegment(svc.id, {
      title: '1. Countdown (Starting Soon)',
      segmentType: 'countdown',
      durationMinutes: 10,
      notes: '10-minute pre-service countdown on /countdown/live before opening.',
      linkedId: null,
      linkedMeta: '600',
    });
    addRundownSegment(svc.id, {
      title: '2. Welcome',
      segmentType: 'graphic',
      durationMinutes: 5,
      notes: 'Display Welcome screen & lower third for service host.',
      linkedId: graphicIds.welcome ?? null,
      linkedMeta: 'Welcome — Year-End Thanksgiving',
    });
    addRundownSegment(svc.id, {
      title: '3. Worship',
      segmentType: 'lyrics',
      durationMinutes: 25,
      notes: 'Two-line livestream lyrics via /lyrics/live (independent from EasyWorship on Laptop 2).',
      linkedId: firstSongId,
      linkedMeta: 'Worship Set',
    });
    addRundownSegment(svc.id, {
      title: '4. Scripture Reading — 2 Corinthians 9:15',
      segmentType: 'scripture',
      durationMinutes: 5,
      notes: 'Main Theme Scripture: “Thanks be unto God for his unspeakable gift.” (KJV)',
      linkedId: 1,
      linkedMeta: '2 Corinthians 9:15',
    });
    addRundownSegment(svc.id, {
      title: '5. Announcements',
      segmentType: 'graphic',
      durationMinutes: 5,
      notes: 'Church announcements & fellowship reminder.',
      linkedId: graphicIds.announcement ?? null,
      linkedMeta: 'Church Announcements',
    });
    addRundownSegment(svc.id, {
      title: '6. Preaching — Message 1: Gift Was Promised (Isaiah 9:6)',
      segmentType: 'presentation',
      durationMinutes: 25,
      notes: 'Import Canva PDF for Message 1 in Presentations module; scripture Isaiah 9:6 ready in Scripture.',
      linkedId: null,
      linkedMeta: 'Isaiah 9:6',
    });
    addRundownSegment(svc.id, {
      title: '7. Preaching — Message 2: Gift Was Manifested (John 1:14)',
      segmentType: 'presentation',
      durationMinutes: 25,
      notes: 'Import Canva PDF for Message 2 in Presentations module; scripture John 1:14 ready in Scripture.',
      linkedId: null,
      linkedMeta: 'John 1:14',
    });
    addRundownSegment(svc.id, {
      title: '8. Preaching — Message 3: Gift Must Be Received With Gratitude (Colossians 2:6–7)',
      segmentType: 'presentation',
      durationMinutes: 25,
      notes: 'Import Canva PDF for Message 3 in Presentations module; scripture Colossians 2:6–7 ready in Scripture.',
      linkedId: null,
      linkedMeta: 'Colossians 2:6–7',
    });
    addRundownSegment(svc.id, {
      title: '9. Closing & Benediction',
      segmentType: 'graphic',
      durationMinutes: 5,
      notes: 'Display Closing graphic and run Closing transition before ending livestream (confirm stop stream).',
      linkedId: graphicIds.closing ?? null,
      linkedMeta: 'Closing & Benediction',
    });

    addLog('info', 'seed', 'Initialized Year-End Thanksgiving 2026 service rundown, KJV scriptures, hymns, and templates.');
  }

  // 7. Idempotently ensure Radiant Thanksgiving 1080p60 MP4 loop, 3 Chapter 1080p masters,
  // and Year-End Party Award/Recognition template exist even on existing databases
  const extraMedia = [
    {
      name: 'Thanksgiving 2026 — 1080p60 Live Motion Loop',
      filename: 'thanksgiving-live-loop-1080p60.mp4',
      category: 'video' as const,
      folder: 'Year-End Thanksgiving 2026',
      mimeType: 'video/mp4',
    },
    {
      name: 'Chapter 01 — Gift Was Promised (Isaiah 9:6)',
      filename: 'chapter-promised-1920x1080.png',
      category: 'background' as const,
      folder: 'Year-End Thanksgiving 2026',
      mimeType: 'image/png',
    },
    {
      name: 'Chapter 02 — Gift Was Manifested (John 1:14)',
      filename: 'chapter-manifested-1920x1080.png',
      category: 'background' as const,
      folder: 'Year-End Thanksgiving 2026',
      mimeType: 'image/png',
    },
    {
      name: 'Chapter 03 — Received With Gratitude (Colossians 2:6–7)',
      filename: 'chapter-gratitude-1920x1080.png',
      category: 'background' as const,
      folder: 'Year-End Thanksgiving 2026',
      mimeType: 'image/png',
    },
  ];

  for (const item of extraMedia) {
    const exists = db.prepare('SELECT id FROM media_assets WHERE filename = ?').get(item.filename);
    const fullPath = path.join(MEDIA_DIR, item.filename);
    if (!exists && fs.existsSync(fullPath)) {
      const stat = fs.statSync(fullPath);
      createMediaAsset({
        name: item.name,
        originalName: item.filename,
        filename: item.filename,
        fileUrl: `/media/files/${item.filename}`,
        mimeType: item.mimeType,
        category: item.category,
        folder: item.folder,
        fileSize: stat.size,
      });
    }
  }

  const awardExists = db
    .prepare("SELECT id FROM graphics_templates WHERE type = 'award-recognition'")
    .get();
  if (!awardExists) {
    createGraphicTemplate({
      name: 'Year-End Party — Award & Recognition',
      type: 'award-recognition',
      fields: {
        churchName: 'NEW LIFE CHURCH OF JESUS CHRIST',
        eventName: 'YEAR-END THANKSGIVING FELLOWSHIP',
        speakerName: 'Honoree / Ministry Team Name',
        speakerTitle: 'Faithful Service & Dedication Award • 2026',
        sermonTitle: 'IN GRATITUDE FOR YOUR SERVICE',
        scriptureReference: 'Colossians 3:23–24 (KJV)',
      },
      backgroundUrl: '/media/files/thanksgiving-live-loop-1080p60.mp4',
      transition: 'ribbon-sweep',
    });
  }

  // 8. Idempotently seed authentic public-domain Bisaya (Cebuano Ang Biblia 1917) & extra KJV passages
  const bisayaCount = (
    db.prepare("SELECT COUNT(*) as c FROM scripture_verses WHERE translation = 'Bisaya'").get() as { c: number }
  ).c;
  if (bisayaCount === 0) {
    importScriptureVerses([
      // Bisaya (Cebuano — Ang Biblia 1917 Public Domain)
      {
        translation: 'Bisaya',
        book: '2 Corinthians',
        chapter: 9,
        verse: 15,
        text: 'Salamat sa Dios tungod sa iyang gasa nga dili matukib.',
      },
      {
        translation: 'Bisaya',
        book: 'Isaiah',
        chapter: 9,
        verse: 6,
        text: 'Kay alang kanato ang usa ka bata natawo, alang kanato ang usa ka anak nga lalake gihatag; ug ang kagamhanan igatungtong sa iyang abaga: ug ang iyang ngalan pagatawgon nga Katingalahan, Magtatambag, Dios nga Makagagahum, Amahan nga Walay Katapusan, Prinsipe sa Pakigdait.',
      },
      {
        translation: 'Bisaya',
        book: 'John',
        chapter: 1,
        verse: 14,
        text: 'Ug ang Pulong nahimong unod, ug mipuyo uban kanato (ug nakita namo ang iyang himaya, ang himaya nga ingon sa bugtong Anak gikan sa Amahan), nga puno sa grasya ug kamatuoran.',
      },
      {
        translation: 'Bisaya',
        book: 'John',
        chapter: 3,
        verse: 16,
        text: 'Kay gihigugma gayud sa Dios ang kalibutan nga tungod niana gihatag niya ang iyang bugtong Anak, aron ang tanan nga motoo kaniya dili malaglag, kondili may kinabuhing dayon.',
      },
      {
        translation: 'Bisaya',
        book: 'Colossians',
        chapter: 2,
        verse: 6,
        text: 'Busa, ingon nga inyong gidawat si Cristo Jesus nga Ginoo, magkinabuhi kamo diha kaniya,',
      },
      {
        translation: 'Bisaya',
        book: 'Colossians',
        chapter: 2,
        verse: 7,
        text: 'nga mga nakagamot ug gipatubo diha kaniya ug gilig-on sa pagtoo, ingon sa gitudlo kaninyo, nga nagamadagayaon sa pagpasalamat.',
      },
      {
        translation: 'Bisaya',
        book: 'Psalms',
        chapter: 100,
        verse: 1,
        text: 'Managsinggit kamo nga malipayon ngadto kang Jehova, kamong tanang kayutaan.',
      },
      {
        translation: 'Bisaya',
        book: 'Psalms',
        chapter: 100,
        verse: 2,
        text: 'Alagara ninyo si Jehova uban sa kalipay: umadto kamo sa iyang atubangan uban sa mga awit.',
      },
      {
        translation: 'Bisaya',
        book: 'Psalms',
        chapter: 100,
        verse: 3,
        text: 'Ilha ninyo nga si Jehova mao ang Dios: siya mao ang nagbuhat kanato, ug kita iya man; kita mao ang iyang katawohan, ug ang mga carnero sa iyang sibsibanan.',
      },
      {
        translation: 'Bisaya',
        book: 'Psalms',
        chapter: 100,
        verse: 4,
        text: 'Sumulod kamo sa iyang mga ganghaan uban sa pagpasalamat, ug ngadto sa iyang mga sawang uban sa pagdayeg: magpasalamat kamo kaniya, ug dayegon ninyo ang iyang ngalan.',
      },
      {
        translation: 'Bisaya',
        book: 'Psalms',
        chapter: 100,
        verse: 5,
        text: 'Kay si Jehova maayo man; ang iyang mahigugmaong-kalolot nagapadayon sa walay katapusan, ug ang iyang kamatuoran ngadto sa tanang mga kaliwatan.',
      },
      {
        translation: 'Bisaya',
        book: 'Psalms',
        chapter: 107,
        verse: 1,
        text: 'Oh magpasalamat kamo kang Jehova; kay siya maayo man; kay ang iyang mahigugmaong-kalolot nagapadayon sa walay katapusan.',
      },
      {
        translation: 'Bisaya',
        book: '1 Thessalonians',
        chapter: 5,
        verse: 18,
        text: 'Magpasalamat kamo sa tanang mga butang; kay kini mao ang kabubut-on sa Dios diha kang Cristo Jesus alang kaninyo.',
      },
      // Additional core KJV verses
      {
        translation: 'KJV',
        book: 'John',
        chapter: 3,
        verse: 16,
        text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
      },
      {
        translation: 'KJV',
        book: 'Romans',
        chapter: 8,
        verse: 28,
        text: 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.',
      },
      {
        translation: 'KJV',
        book: 'Philippians',
        chapter: 4,
        verse: 13,
        text: 'I can do all things through Christ which strengtheneth me.',
      },
    ]);
  }

  // 9. Auto-load complete 66-book public-domain KJV & Cebuano/Bisaya Bibles into local SQLite
  const kjvAdded = importFullBibleJsonIfNeeded('KJV', path.join(DATA_DIR, 'bibles', 'en_kjv.json'));
  if (kjvAdded > 0) {
    addLog('info', 'scripture', `Loaded complete 66-book KJV Bible (${kjvAdded} verses) into SQLite.`);
  }
  const cebAdded = importFullBibleJsonIfNeeded('Bisaya', path.join(DATA_DIR, 'bibles', 'ceb_oapd.json'));
  if (cebAdded > 0) {
    addLog('info', 'scripture', `Loaded complete 66-book Bisaya Bible (${cebAdded} verses) into SQLite.`);
  }
}
