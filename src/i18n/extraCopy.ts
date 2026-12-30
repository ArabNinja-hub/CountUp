import type { Language } from '../types';

/**
 * Extra plain labels for the daily-work steps on Home and the grouped
 * settings menu. Kept in a small file so screenText stays easy to scan.
 */
export const homeExtra = {
  en: {
    dailyTitle: 'Daily work',
    dailyHint: 'Tap a step to open it.',
    stepAddHint: 'Add your items.',
    stepSellHint: 'Tap items and take payment.',
    stepCreditHint: 'Record customer payments.',
    stepReportHint: 'See today’s numbers.',
  },
  bem: {
    dailyTitle: 'Imilimo ya cila bushiku',
    dailyHint: 'Tineni icilumba pakwisula.',
    stepAddHint: 'Ongeeni ifintu.',
    stepSellHint: 'Tineni ifintu kabili pokeleni indalama.',
    stepCreditHint: 'Lembeni malipilo ya bashiti.',
    stepReportHint: 'Moneni amalonda ya lelo.',
  },
  nya: {
    dailyTitle: 'Ntchito ya tsiku ndi tsiku',
    dailyHint: 'Dinani sitepe kuti mutsegule.',
    stepAddHint: 'Onjezani zinthu.',
    stepSellHint: 'Dinani zinthu ndi kulandira malipiro.',
    stepCreditHint: 'Lembani malipiro a makasitomala.',
    stepReportHint: 'Onani malonda a lero.',
  },
} satisfies Record<Language, Record<string, string>>;

export const menuExtra = {
  en: {
    restock: 'Restock',
    openCreditBook: 'Credit book',
    groupShop: 'Shop',
    groupAccount: 'Account & data',
  },
  bem: {
    restock: 'Bikeni ifipe',
    openCreditBook: 'Icitabo ca makongole',
    groupShop: 'Shopo',
    groupAccount: 'Akaunti ne fyebo',
  },
  nya: {
    restock: 'Onjezani katundu',
    openCreditBook: 'Buku la mangawa',
    groupShop: 'Shopu',
    groupAccount: 'Akaunti ndi deta',
  },
} satisfies Record<Language, Record<string, string>>;
