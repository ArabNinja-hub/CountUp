import type { BusinessTypeId, BusinessTypeSalesMode } from '../../shared/businessTypes';

/** Real numbers the Home screen can show for every shop. */
export type MetricId =
  | 'revenue'
  | 'orders'
  | 'items_sold'
  | 'customers_served'
  | 'money_received'
  | 'outstanding'
  | 'low_stock'
  | 'expenses'
  | 'stock_value'
  | 'profit';

export interface IndustryExperience {
  workspaceLabel: string;
  sellLabel: string;
  stockLabel: string;
  creditLabel: string;
  reportsLabel: string;
  addItemLabel: string;
  addItemHint: string;
  sellHint: string;
  stockHint: string;
  /** Four cards, in order, shown on the Home summary. */
  metrics: MetricId[];
  /** Short, honest tips that fit the way this business works. */
  tips: string[];
}

const baseCredit = 'Credit book';
const baseReports = 'Reports';

export const industryExperience: Record<BusinessTypeId, IndustryExperience> = {
  general_retail: {
    workspaceLabel: 'Sales & stock',
    sellLabel: 'Sell',
    stockLabel: 'Stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add a product',
    addItemHint: 'Add the goods you sell.',
    sellHint: 'Pick items and take payment.',
    stockHint: 'Check stock and restock low items.',
    metrics: ['revenue', 'items_sold', 'outstanding', 'low_stock'],
    tips: [
      'Set a low-stock level for fast sellers so they show on Home.',
      'Record credit sales under the customer name to keep the debt clear.',
      'Add a buying price to see your profit in reports.',
    ],
  },
  phone_electronics: {
    workspaceLabel: 'Phones & electronics',
    sellLabel: 'Sell device',
    stockLabel: 'Devices & stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add a device or accessory',
    addItemHint: 'Add phones, accessories and other items you sell.',
    sellHint: 'Pick the device or accessory and take payment.',
    stockHint: 'Check devices and accessories, then restock low items.',
    metrics: ['revenue', 'items_sold', 'outstanding', 'low_stock'],
    tips: [
      'Put the brand and model in the item name, for example "Tecno Spark 20".',
      'Record the customer name on every credit sale to track phone debts.',
      'Set a low-stock level for chargers and cases that sell fast.',
    ],
  },
  hardware_building: {
    workspaceLabel: 'Hardware & materials',
    sellLabel: 'Sell material',
    stockLabel: 'Materials stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add a material',
    addItemHint: 'Add cement, fittings, timber and other materials.',
    sellHint: 'Pick the material, quantity and price.',
    stockHint: 'Check materials and restock low items.',
    metrics: ['revenue', 'stock_value', 'outstanding', 'low_stock'],
    tips: [
      'Use the unit label for bags, pieces, metres or kilograms.',
      'Add a buying price to see the value of stock you hold.',
      'Record builder and contractor debts in the Credit book.',
    ],
  },
  grocery_supermarket: {
    workspaceLabel: 'Grocery & supermarket',
    sellLabel: 'Sell goods',
    stockLabel: 'Goods & stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add a product',
    addItemHint: 'Add the goods you sell each day.',
    sellHint: 'Pick the goods and take payment.',
    stockHint: 'Check stock and restock fast sellers.',
    metrics: ['revenue', 'items_sold', 'low_stock', 'outstanding'],
    tips: [
      'Set a low-stock level for fast sellers so they show on Home.',
      'Use the unit label for pieces, packets, bottles or kilograms.',
      'Record credit sales under the customer name to keep debts clear.',
    ],
  },
  automotive_spare_parts: {
    workspaceLabel: 'Automotive & spares',
    sellLabel: 'Sell part',
    stockLabel: 'Parts stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add a part',
    addItemHint: 'Add spare parts and other items you sell.',
    sellHint: 'Pick the part, quantity and price.',
    stockHint: 'Check parts and restock low items.',
    metrics: ['revenue', 'items_sold', 'low_stock', 'outstanding'],
    tips: [
      'Put the part number and vehicle model in the item name.',
      'Use the unit label for pieces, sets or litres.',
      'Record garage and driver debts in the Credit book.',
    ],
  },
  // Legacy types. Kept for saved shops and older app versions. Not offered now.
  restaurant_takeaway: {
    workspaceLabel: 'Sales & stock',
    sellLabel: 'Record sale',
    stockLabel: 'Stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add an item',
    addItemHint: 'Add the items you sell.',
    sellHint: 'Pick items and take payment.',
    stockHint: 'Check stock and restock low items.',
    metrics: ['revenue', 'items_sold', 'outstanding', 'expenses'],
    tips: [
      'Record each sale when it happens so the day total is right.',
      'Record credit sales under the customer name to keep the debt clear.',
      'Record costs in Expenses to see your profit.',
    ],
  },
  salon_barbershop: {
    workspaceLabel: 'Sales & stock',
    sellLabel: 'Record sale',
    stockLabel: 'Stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add an item',
    addItemHint: 'Add the items you sell.',
    sellHint: 'Pick items and take payment.',
    stockHint: 'Check stock and restock low items.',
    metrics: ['revenue', 'money_received', 'outstanding', 'expenses'],
    tips: [
      'Record each sale when it happens so the day total is right.',
      'Record credit sales under the customer name to keep the debt clear.',
      'Record costs in Expenses to see your profit.',
    ],
  },
  wholesale_distribution: {
    workspaceLabel: 'Wholesale & distribution',
    sellLabel: 'New order',
    stockLabel: 'Bulk stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add a stock item',
    addItemHint: 'Add the goods you sell in bulk.',
    sellHint: 'Pick the goods, quantity and price.',
    stockHint: 'Check bulk stock and restock low items.',
    metrics: ['revenue', 'items_sold', 'outstanding', 'expenses'],
    tips: [
      'Use the unit label for boxes, crates, packs or pieces.',
      'Add a buying price to see your profit on bulk goods.',
      'Track shop and trader debts in the Credit book.',
    ],
  },
  clothing_boutique: {
    workspaceLabel: 'Clothing & boutique',
    sellLabel: 'Sell garment',
    stockLabel: 'Clothing stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add a garment',
    addItemHint: 'Add clothes, shoes and accessories you sell.',
    sellHint: 'Pick the size and colour, then take payment.',
    stockHint: 'Check clothing stock and restock low items.',
    metrics: ['revenue', 'items_sold', 'stock_value', 'outstanding'],
    tips: [
      'Put the size and colour in the item name, for example "Dress M - blue".',
      'Add a buying price to see the value of stock you hold.',
      'Record customer debts in the Credit book.',
    ],
  },
  pharmacy: {
    workspaceLabel: 'Pharmacy',
    sellLabel: 'Sell medicine',
    stockLabel: 'Medicine stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add a medicine',
    addItemHint: 'Add medicines and health products you sell.',
    sellHint: 'Pick the medicine and quantity, then take payment.',
    stockHint: 'Check medicine stock and restock low items.',
    metrics: ['revenue', 'items_sold', 'low_stock', 'outstanding'],
    tips: [
      'Put the medicine name and strength in the item name.',
      'Set a low-stock level for medicines you sell every day.',
      'Add a buying price to see your profit in reports.',
    ],
  },
  other: {
    workspaceLabel: 'Sales & stock',
    sellLabel: 'Record sale',
    stockLabel: 'Stock',
    creditLabel: baseCredit,
    reportsLabel: baseReports,
    addItemLabel: 'Add an item',
    addItemHint: 'Add the goods or services you sell.',
    sellHint: 'Pick items and take payment.',
    stockHint: 'Check stock and restock low items.',
    metrics: ['revenue', 'money_received', 'outstanding', 'expenses'],
    tips: [
      'Set a low-stock level for items you sell often.',
      'Record credit sales under the customer name to keep the debt clear.',
      'Record costs in Expenses to see your profit.',
    ],
  },
};

/** Small wording changes for an "Other" shop, based on what it sells. */
function otherExperienceFor(salesMode: BusinessTypeSalesMode | null): IndustryExperience {
  const base = industryExperience.other;
  if (salesMode === 'products') {
    return {
      ...base,
      addItemLabel: 'Add a product',
      addItemHint: 'Add the goods you sell.',
      sellHint: 'Pick items and take payment.',
      metrics: ['revenue', 'items_sold', 'outstanding', 'low_stock'],
    };
  }
  if (salesMode === 'services') {
    return {
      ...base,
      workspaceLabel: 'Sales & services',
      addItemLabel: 'Add an item',
      addItemHint: 'Add the items or services you sell.',
      sellHint: 'Record each sale and take payment.',
      metrics: ['revenue', 'money_received', 'outstanding', 'expenses'],
      tips: [
        'Record every sale on the same day so reports show your income.',
        'Record credit sales under the customer name to keep the debt clear.',
        'Record costs in Expenses to see your profit.',
      ],
    };
  }
  if (salesMode === 'both') {
    return {
      ...base,
      workspaceLabel: 'Sales & services',
      addItemLabel: 'Add an item',
      addItemHint: 'Add the goods and services you sell.',
      sellHint: 'Record each sale and take payment.',
      metrics: ['revenue', 'items_sold', 'outstanding', 'expenses'],
      tips: [
        'Record every sale on the same day so reports show your income.',
        'Record credit sales under the customer name to keep the debt clear.',
        'Record costs in Expenses to see your profit.',
      ],
    };
  }
  return base;
}

/** Returns the wording for a shop, including the "Other" sales mode. */
export function getIndustryExperience(
  businessType: BusinessTypeId,
  salesMode: BusinessTypeSalesMode | null = null
): IndustryExperience {
  if (businessType === 'other') return otherExperienceFor(salesMode);
  return industryExperience[businessType] ?? industryExperience.general_retail;
}

export const metricLabels: Record<MetricId, Record<'en' | 'bem' | 'nya', string>> = {
  revenue: { en: "Today's revenue", bem: 'Indalama za lelo', nya: 'Ndalama zalero' },
  orders: { en: 'Orders today', bem: 'Oda za lelo', nya: 'Maoda a lero' },
  items_sold: {
    en: 'Items sold today',
    bem: 'Ifintu fashitishwa lelo',
    nya: 'Zinthu zogulitsidwa lero',
  },
  customers_served: {
    en: 'Customers served today',
    bem: 'Abakashtomi babombelwa lelo',
    nya: 'Makasitomalu athandizidwa lero',
  },
  money_received: {
    en: 'Money received',
    bem: 'Indalama isepelwe',
    nya: 'Ndalama zolandilidwa',
  },
  outstanding: {
    en: 'Outstanding debts',
    bem: 'Amakongole ayashele',
    nya: 'Mangawa otsala',
  },
  low_stock: {
    en: 'Low-stock products',
    bem: 'Ifipe fili pepi kupwa',
    nya: "Katundu watsala pang'ono",
  },
  expenses: { en: 'Expenses today', bem: 'Amanko a lelo', nya: 'Ndalama zogwiritsa ntchito lero' },
  stock_value: {
    en: 'Stock value at cost',
    bem: 'Umuti wa ifipe ku ntengo wa kugula',
    nya: 'Mtengo wa katundu wogula',
  },
  profit: {
    en: 'Estimated profit',
    bem: 'Inzuzu (estimate)',
    nya: 'Phindu (estimate)',
  },
};

export const industryMetricHints: Record<MetricId, Record<'en' | 'bem' | 'nya', string>> = {
  revenue: {
    en: 'From sales recorded today',
    bem: 'Ukufuma ku fashitishwa lelo',
    nya: 'Kuchokera ku zogulitsidwa lero',
  },
  orders: { en: 'Sales recorded today', bem: 'Ifashitishwa lelo', nya: 'Zogulitsidwa lero' },
  items_sold: {
    en: 'Total quantity sold today',
    bem: 'Ubwingi bwafuma lelo',
    nya: 'Chiwerengero chogulitsidwa lero',
  },
  customers_served: {
    en: 'Sales completed today',
    bem: 'Ifashitishwa lelo',
    nya: 'Zogulitsidwa lero',
  },
  money_received: {
    en: 'Cash and mobile money today',
    bem: 'Indalama ne mobile money lelo',
    nya: 'Ndalama ndi mobile money lero',
  },
  outstanding: {
    en: 'Money customers still owe',
    bem: 'Indalama abakashtomi bacili nayo',
    nya: 'Ndalama zomwe makasitomala akudikira',
  },
  low_stock: {
    en: 'Items at or below their alert level',
    bem: 'Ifipe ifili pa cishibilo',
    nya: 'Zinthu zofika pa chenjezo',
  },
  expenses: {
    en: 'Costs recorded today',
    bem: 'Amanko ayalembwa lelo',
    nya: 'Ndalama zogwiritsa ntchito lero',
  },
  stock_value: {
    en: 'Buying price × quantity on hand',
    bem: 'Ntengo wa kugula × ubwingi',
    nya: 'Mtengo wogula × chiwerengero',
  },
  profit: {
    en: 'Sales minus buying price',
    bem: 'Ukushitisha ukufyelela ntengo wa kugula',
    nya: 'Kugulitsa kuchotsa mtengo wogula',
  },
};
