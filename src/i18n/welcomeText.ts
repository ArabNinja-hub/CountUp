import type { Language } from '../types';

/**
 * Text for the welcome screen that shows once, right after a shopkeeper
 * creates a shop, before the shop itself opens.
 */
export interface WelcomeCopy {
  title: string;
  ready: (shop: string) => string;
  opening: string;
  openNow: string;
}

export const welcomeCopy: Record<Language, WelcomeCopy> = {
  en: {
    title: 'Welcome to CountUp',
    ready: (shop) => `${shop} is ready.`,
    opening: 'Your shop is opening…',
    openNow: 'Open my shop',
  },
  bem: {
    title: 'Mwaiseni kuli CountUp',
    ready: (shop) => `${shop} yalikwata.`,
    opening: 'Ishopu yenu yaisulwa…',
    openNow: 'Isuleni shopu yandi',
  },
  nya: {
    title: 'Moni ku CountUp',
    ready: (shop) => `${shop} yakonzeka.`,
    opening: 'Shopu yanu ikutseguka…',
    openNow: 'Tsegulani shopu yanga',
  },
};
