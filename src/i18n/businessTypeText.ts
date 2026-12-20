import type { Language } from '../types';
import type { BusinessTypeId, BusinessTypeSalesMode } from '../../shared/businessTypes';

/**
 * Plain words for the business-type question at sign-up, the Settings change
 * and the Home prompt for existing shops.
 */
export interface BusinessTypeCopy {
  question: string;
  types: Record<BusinessTypeId, string>;
  otherLabel: string;
  otherPlaceholder: string;
  salesModeQuestion: string;
  salesModeOptions: Record<BusinessTypeSalesMode, string>;
  salesModeRequired: string;
  chooseType: string;
  otherRequired: string;
  settingsRow: string;
  changeTitle: string;
  changeHint: string;
  save: string;
  saving: string;
  saved: string;
  saveFailed: string;
  offline: string;
  cancel: string;
  homePromptTitle: string;
  homePromptBody: string;
  homePromptAction: string;
  notNow: string;
}

export const businessTypeCopy: Record<Language, BusinessTypeCopy> = {
  en: {
    question: 'What type of business do you run?',
    types: {
      general_retail: 'General Retail / Shop',
      phone_electronics: 'Phone & Electronics Shop',
      hardware_building: 'Hardware & Building Materials',
      grocery_supermarket: 'Grocery & Supermarket',
      automotive_spare_parts: 'Automotive & Spare Parts',
      restaurant_takeaway: 'Restaurant & Takeaway',
      salon_barbershop: 'Salon & Barbershop',
      wholesale_distribution: 'Wholesale & Distribution',
      clothing_boutique: 'Clothing & Boutique',
      pharmacy: 'Pharmacy',
      other: 'Other',
    },
    otherLabel: 'Tell us what kind of business you operate.',
    otherPlaceholder: 'e.g. Printing and stationery',
    salesModeQuestion: 'What do you mainly sell?',
    salesModeOptions: {
      products: 'Physical products',
      services: 'Services',
      both: 'Both products and services',
    },
    salesModeRequired: 'Choose whether you sell products, services or both.',
    chooseType: 'Choose your business type.',
    otherRequired: 'Tell us what kind of business you operate.',
    settingsRow: 'Business type',
    changeTitle: 'Business type',
    changeHint: 'Choose the type that fits your shop best.',
    save: 'Save business type',
    saving: 'Saving…',
    saved: 'Business type saved.',
    saveFailed: 'Could not save your business type. Try again.',
    offline: 'Connect to the internet to change your business type.',
    cancel: 'Cancel',
    homePromptTitle: 'Tell us what type of business you run',
    homePromptBody: 'This helps CountUp set up your shop the right way.',
    homePromptAction: 'Choose business type',
    notNow: 'Not now',
  },
  bem: {
    question: 'Businesi yenu ni ya musango nshi?',
    types: {
      general_retail: 'Shopo ya fya gula fya cila bushiku',
      phone_electronics: 'Shopo ya foni ne electronics',
      hardware_building: 'Hardware ne fya kubaka',
      grocery_supermarket: 'Grocery ne supermarket',
      automotive_spare_parts: 'Fya motoka ne spare parts',
      restaurant_takeaway: 'Restaurant ne fya kweba',
      salon_barbershop: 'Salon ne barbershop',
      wholesale_distribution: 'Wholesale ne kukabila fya gula',
      clothing_boutique: 'Fya kwambala ne boutique',
      pharmacy: 'Famasi',
      other: 'Fimbi',
    },
    otherLabel: 'Twebeni musango wa businesi yenu.',
    otherPlaceholder: 'e.g. Uku printa ne stationery',
    salesModeQuestion: 'Muleeshitisha nshi?',
    salesModeOptions: {
      products: 'Ifintu (products)',
      services: 'Imibombele (services)',
      both: 'Ifintu ne mibombele',
    },
    salesModeRequired: 'Saleni nshi muleeshitisha: ifintu, imibombele, nangula fyonse.',
    chooseType: 'Saleni musango wa businesi yenu.',
    otherRequired: 'Twebeni musango wa businesi yenu.',
    settingsRow: 'Musango wa businesi',
    changeTitle: 'Musango wa businesi',
    changeHint: 'Saleni musango uwakufwanana ne shopu yenu.',
    save: 'Bikeni musango wa businesi',
    saving: 'Tubika…',
    saved: 'Musango wa businesi wabikwa.',
    saveFailed: 'Tafilwa ukubika musango wa businesi. Citileni kabili.',
    offline: 'Kuti mwaluka musango wa businesi, mukwete pa intaneti.',
    cancel: 'Lekeni',
    homePromptTitle: 'Twebeni musango wa businesi yenu',
    homePromptBody: 'Ifi fyafwa CountUp ukukonzeka shopu yenu bwino.',
    homePromptAction: 'Saleni musango wa businesi',
    notNow: 'Teeno',
  },
  nya: {
    question: 'Kodi mumachita bizinesi yanji?',
    types: {
      general_retail: 'Shopu yamagulidwe onse',
      phone_electronics: 'Foni ndi electronics',
      hardware_building: 'Hardware ndi zomangamanga',
      grocery_supermarket: 'Grocery ndi supermarket',
      automotive_spare_parts: 'Magalimoto ndi spare parts',
      restaurant_takeaway: 'Restaurant ndi zotenga kunyumba',
      salon_barbershop: 'Salon ndi barbershop',
      wholesale_distribution: 'Wholesale ndi kugawa katundu',
      clothing_boutique: 'Zovala ndi boutique',
      pharmacy: 'Mankhwala (pharmacy)',
      other: 'Zina',
    },
    otherLabel: 'Tiuzeni mumachita bizinesi yanji.',
    otherPlaceholder: 'e.g. Kusindikiza ndi stationery',
    salesModeQuestion: 'Mumagulitsa chiyani?',
    salesModeOptions: {
      products: 'Zinthu (products)',
      services: 'Ntchito (services)',
      both: 'Zinthu ndi ntchito',
    },
    salesModeRequired: 'Sankhani ngati mumagulitsa zinthu, ntchito, kapena zonse ziwiri.',
    chooseType: 'Sankhani mtundu wa bizinesi yanu.',
    otherRequired: 'Tiuzeni mumachita bizinesi yanji.',
    settingsRow: 'Mtundu wa bizinesi',
    changeTitle: 'Mtundu wa bizinesi',
    changeHint: 'Sankhani mtundu womwe umayenera shopu yanu.',
    save: 'Sungani mtundu wa bizinesi',
    saving: 'Tikupanga…',
    saved: 'Mtundu wa bizinesi wasungidwa.',
    saveFailed: 'Sunalephera kusunga mtundu wa bizinesi. Yesani kachiwiri.',
    offline: 'Kuti musinthe mtundu wa bizinesi, muyenera kukhala pa intaneti.',
    cancel: 'Lekani',
    homePromptTitle: 'Tiuzeni mtundu wa bizinesi yanu',
    homePromptBody: 'Izi zimathandiza CountUp kukonza shopu yanu bwino.',
    homePromptAction: 'Sankhani mtundu wa bizinesi',
    notNow: 'Osati pano',
  },
};
