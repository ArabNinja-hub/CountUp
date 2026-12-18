import type { Language } from '../types';

/**
 * Extra plain labels for the daily-work steps on Home and the grouped
 * settings menu. Kept in a small file so screenText stays easy to scan.
 */
export const homeExtra = {
  en: {
    dailyTitle: 'Daily work',
    dailyHint: 'Follow these four steps each day. Tap a step to open it.',
    stepAddHint: 'Add the goods you sell.',
    stepSellHint: 'Pick items and take payment.',
    stepCreditHint: 'Record payments from customers who owe you.',
    stepReportHint: 'See sales, profit and stock for the day.',
  },
  bem: {
    dailyTitle: 'Imilimo ya cila bushiku',
    dailyHint: 'Konsebweni izi nshindo shine cila bushiku. Tineni icilumba pakwisula.',
    stepAddHint: 'Bikeni ifipe fimushitisha.',
    stepSellHint: 'Saleni ifipe kabili pokeleni indalama.',
    stepCreditHint: 'Lembeni indalama ishalipilwa ne bashita abakukwetele.',
    stepReportHint: 'Moneni amalonda, bunonshi ne fipe fya lelo.',
  },
  nya: {
    dailyTitle: 'Ntchito ya tsiku ndi tsiku',
    dailyHint: 'Tsatirani masitepe anayi awa tsiku lililonse. Dinani sitepe kuti mutsegule.',
    stepAddHint: 'Onjezani zinthu zomwe mumagulitsa.',
    stepSellHint: 'Sankhani katundu ndi kulandira malipiro.',
    stepCreditHint: 'Lembani malipiro kuchokera kwa makasitomala amene ali ndi mangawa.',
    stepReportHint: 'Onani malonda, phindu ndi katundu a lero.',
  },
} satisfies Record<Language, Record<string, string>>;

export const menuExtra = {
  en: {
    restock: 'Restock',
    openCreditBook: 'Open credit book',
    groupShop: 'Shop',
    groupAccount: 'Account & data',
  },
  bem: {
    restock: 'Bikeni ifipe',
    openCreditBook: 'Isuleni ibuku lya makongole',
    groupShop: 'Shopo',
    groupAccount: 'Akaunti ne fyebo',
  },
  nya: {
    restock: 'Onjezani katundu',
    openCreditBook: 'Tsegulani buku la mangawa',
    groupShop: 'Shopu',
    groupAccount: 'Akaunti ndi deta',
  },
} satisfies Record<Language, Record<string, string>>;
