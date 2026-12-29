import type { Language } from '../types';
import type {
  BusinessEntryConfig,
  BusinessEntryField,
  EntryCategoryId,
  EntryFieldId,
  EntryFieldOptionId,
} from '../../shared/businessEntryTypes';

export interface EntryFieldCopy {
  label: string;
  placeholder: string;
}

export interface BusinessEntryCopy {
  categoryLabel: string;
  categoryHint: string;
  otherCategory: string;
  customCategoryLabel: string;
  customCategoryPlaceholder: string;
  fieldsSectionLabel: string;
  fieldsHint: string;
  choiceHint: string;
  categoryRowLabel: string;
  detailsRowLabel: string;
  categories: Record<EntryCategoryId, string>;
  fields: Record<EntryFieldId, EntryFieldCopy>;
  fieldOptions: Record<EntryFieldOptionId, string>;
}

export const businessEntryCopy: Record<Language, BusinessEntryCopy> = {
  en: {
    categoryLabel: 'Category',
    categoryHint: 'Optional. Pick one or choose Other to type your own.',
    otherCategory: 'Other',
    customCategoryLabel: 'Type your category',
    customCategoryPlaceholder: 'e.g. Phones (new)',
    fieldsSectionLabel: 'More item details',
    fieldsHint: 'All details are optional.',
    choiceHint: 'Choose one',
    categoryRowLabel: 'Category',
    detailsRowLabel: 'Details',
    categories: {
      phones_new: 'Phones (new)',
      phones_used: 'Phones (used)',
      chargers_cables: 'Chargers & cables',
      cases_screen_protectors: 'Cases & screen protectors',
      earphones_speakers: 'Earphones & speakers',
      power_banks: 'Power banks',
      accessories: 'Accessories',
      cement: 'Cement',
      bricks_blocks: 'Bricks & blocks',
      timber_boards: 'Timber & boards',
      paint: 'Paint',
      plumbing_fittings: 'Plumbing & fittings',
      electrical: 'Electrical',
      tools: 'Tools',
      roofing: 'Roofing',
      food_staples: 'Food staples',
      drinks: 'Drinks',
      snacks: 'Snacks',
      household: 'Household',
      toiletries: 'Toiletries',
      baby_care: 'Baby care',
      frozen: 'Frozen',
      engine: 'Engine',
      brakes: 'Brakes',
      suspension: 'Suspension',
      filters: 'Filters',
      body_panels: 'Body & panels',
      tyres_tubes: 'Tyres & tubes',
      oils_fluids: 'Oils & fluids',
      men: 'Men',
      women: 'Women',
      kids: 'Kids',
      shoes: 'Shoes',
      bags: 'Bags',
      tablets_capsules: 'Tablets & capsules',
      syrups_suspensions: 'Syrups & suspensions',
      injections: 'Injections',
      first_aid: 'First aid',
      skin_care: 'Skin care',
      medical_supplies: 'Medical supplies',
      beverages: 'Beverages',
      food: 'Food',
      building: 'Building',
      personal_care: 'Personal care',
      stationery: 'Stationery',
      everyday_goods: 'Everyday goods',
      food_drinks: 'Food & drinks',
      electronics: 'Electronics',
      other: 'Other',
    },
    fields: {
      brand: { label: 'Brand', placeholder: 'e.g. Samsung' },
      model: { label: 'Model', placeholder: 'e.g. Spark 20' },
      storage_ram: { label: 'Storage & RAM', placeholder: 'e.g. 128GB / 4GB' },
      colour: { label: 'Colour', placeholder: 'e.g. Black' },
      condition: { label: 'Condition', placeholder: 'Choose New or Used' },
      imei_serial: { label: 'IMEI or serial', placeholder: 'e.g. 356789012345678' },
      size_spec: { label: 'Size or spec', placeholder: 'e.g. 50kg bag' },
      colour_finish: { label: 'Colour or finish', placeholder: 'e.g. Gloss white' },
      pack_size: { label: 'Pack size', placeholder: 'e.g. 500g' },
      expiry_date: { label: 'Expiry date', placeholder: 'e.g. 2027-06' },
      part_number: { label: 'Part number', placeholder: 'e.g. TOY-04465' },
      vehicle_make_model: { label: 'Vehicle make & model', placeholder: 'e.g. Toyota Hilux' },
      size: { label: 'Size', placeholder: 'e.g. M, 32, 8' },
      strength: { label: 'Strength', placeholder: 'e.g. 500mg' },
      batch_number: { label: 'Batch number', placeholder: 'e.g. BN-2045' },
      pack_carton_size: { label: 'Pack or carton size', placeholder: 'e.g. 12 x 500ml' },
      size_colour: { label: 'Size or colour', placeholder: 'e.g. 1kg / Blue' },
      details: { label: 'Details', placeholder: 'e.g. Handmade, 20 pieces' },
    },
    fieldOptions: {
      new: 'New',
      used: 'Used',
    },
  },
  bem: {
    categoryLabel: 'Icimo',
    categoryHint: 'Tekesha. Saleni cimo nelyo saleni Fimbi pakulemba cenu.',
    otherCategory: 'Fimbi',
    customCategoryLabel: 'Lembeni icimo cenu',
    customCategoryPlaceholder: 'Mfano: Foni (ipya)',
    fieldsSectionLabel: 'Ifyebo fimbi pa cintu',
    fieldsHint: 'Ifyebo fyonse fitekesha.',
    choiceHint: 'Saleni cimo',
    categoryRowLabel: 'Icimo',
    detailsRowLabel: 'Ifyebo',
    categories: {
      phones_new: 'Foni (ipya)',
      phones_used: 'Foni (yakale)',
      chargers_cables: 'Ma charger ne cable',
      cases_screen_protectors: 'Ma case ne fya kulinda screen',
      earphones_speakers: 'Ma earphone ne speaker',
      power_banks: 'Ma power bank',
      accessories: 'Ifya kuonkolwesha',
      cement: 'Simenti',
      bricks_blocks: 'Amabula ne mablock',
      timber_boards: 'Amapulanga ne board',
      paint: 'Paenti',
      plumbing_fittings: 'Fya plumping ne fittings',
      electrical: 'Fya lulengu',
      tools: 'Ifibomfeshiwa',
      roofing: 'Fya pa mulu',
      food_staples: 'Ifyakulya fya cila bushiku',
      drinks: 'Ifyakunwa',
      snacks: 'Ifya kulya fapakati',
      household: 'Fya mu ng’anda',
      toiletries: 'Fya kusukila',
      baby_care: 'Fya bana',
      frozen: 'Ifyabikilwe mu frozen',
      engine: 'Injini',
      brakes: 'Mabrake',
      suspension: 'Suspension',
      filters: 'Mafilita',
      body_panels: 'Fya umubili ne panels',
      tyres_tubes: 'Amatayala ne tubes',
      oils_fluids: 'Amafuta ne fluids',
      men: 'Abaume',
      women: 'Abanamayo',
      kids: 'Abana',
      shoes: 'Inkwawo',
      bags: 'Ama bag',
      tablets_capsules: 'Mapani ne capsules',
      syrups_suspensions: 'Syrups ne suspensions',
      injections: 'Injection',
      first_aid: 'Uwafwilisho wa kubalilapo',
      skin_care: 'Fya pa lususu',
      medical_supplies: 'Ifya pa chipatala',
      beverages: 'Ifyakunwa',
      food: 'Ifyakulya',
      building: 'Fya kubaka',
      personal_care: 'Fya pa muntu',
      stationery: 'Stationery',
      everyday_goods: 'Ifintu fya cila bushiku',
      food_drinks: 'Ifyakulya ne ifyakunwa',
      electronics: 'Electronics',
      other: 'Fimbi',
    },
    fields: {
      brand: { label: 'Brand', placeholder: 'Mfano: Samsung' },
      model: { label: 'Model', placeholder: 'Mfano: Spark 20' },
      storage_ram: { label: 'Storage ne RAM', placeholder: 'Mfano: 128GB / 4GB' },
      colour: { label: 'Ilangi', placeholder: 'Mfano: Black' },
      condition: { label: 'Cilondolola', placeholder: 'Saleni Ipya nelyo Yakale' },
      imei_serial: { label: 'IMEI nelyo serial', placeholder: 'Mfano: 356789012345678' },
      size_spec: { label: 'Ingano nelyo spec', placeholder: 'Mfano: 50kg bag' },
      colour_finish: { label: 'Ilangi nelyo finish', placeholder: 'Mfano: Gloss white' },
      pack_size: { label: 'Ingano ya pack', placeholder: 'Mfano: 500g' },
      expiry_date: { label: 'Ubushiku bwa kupwa', placeholder: 'Mfano: 2027-06' },
      part_number: { label: 'Nambala ya part', placeholder: 'Mfano: TOY-04465' },
      vehicle_make_model: { label: 'Make ne model ya motoka', placeholder: 'Mfano: Toyota Hilux' },
      size: { label: 'Ingano', placeholder: 'Mfano: M, 32, 8' },
      strength: { label: 'Strength', placeholder: 'Mfano: 500mg' },
      batch_number: { label: 'Nambala ya batch', placeholder: 'Mfano: BN-2045' },
      pack_carton_size: { label: 'Ingano ya pack nelyo carton', placeholder: 'Mfano: 12 x 500ml' },
      size_colour: { label: 'Ingano nelyo ilangi', placeholder: 'Mfano: 1kg / Blue' },
      details: { label: 'Ifyebo', placeholder: 'Mfano: Cipangwa na maboko, 20 pieces' },
    },
    fieldOptions: {
      new: 'Ipya',
      used: 'Yakale',
    },
  },
  nya: {
    categoryLabel: 'Gulu',
    categoryHint: 'Mukonza. Sankhani limodzi kapena Zina kulemba lanu.',
    otherCategory: 'Zina',
    customCategoryLabel: 'Lembani gulu lanu',
    customCategoryPlaceholder: 'e.g. Foni (zatsopano)',
    fieldsSectionLabel: 'Zambiri za chinthu',
    fieldsHint: 'Zambiri zonse ndi zosafunika.',
    choiceHint: 'Sankhani chimodzi',
    categoryRowLabel: 'Gulu',
    detailsRowLabel: 'Zambiri',
    categories: {
      phones_new: 'Foni (zatsopano)',
      phones_used: 'Foni (zakale)',
      chargers_cables: 'Ma charger ndi zingwe',
      cases_screen_protectors: 'Ma case ndi zoteteza screen',
      earphones_speakers: 'Ma earphone ndi speaker',
      power_banks: 'Ma power bank',
      accessories: 'Zowonjezera',
      cement: 'Simenti',
      bricks_blocks: 'Njerwa ndi mablock',
      timber_boards: 'Matabwa ndi board',
      paint: 'Penti',
      plumbing_fittings: 'Za madzi ndi fittings',
      electrical: 'Za magetsi',
      tools: 'Zida',
      roofing: 'Za padenga',
      food_staples: 'Zakudya zatsiku ndi tsiku',
      drinks: 'Zakumwa',
      snacks: 'Zakudya zapakati',
      household: 'Zapakhomo',
      toiletries: 'Zapachipinda cha kusamba',
      baby_care: 'Zokhudza ana',
      frozen: 'Zozizira',
      engine: 'Injini',
      brakes: 'Mabrake',
      suspension: 'Suspension',
      filters: 'Mafilita',
      body_panels: 'Za thupi ndi panels',
      tyres_tubes: 'Matayala ndi tubes',
      oils_fluids: 'Mafuta ndi fluids',
      men: 'Amuna',
      women: 'Akazi',
      kids: 'Ana',
      shoes: 'Nkhwala',
      bags: 'Matumba',
      tablets_capsules: 'Mapiritsi ndi capsules',
      syrups_suspensions: 'Syrups ndi suspensions',
      injections: 'Ma injection',
      first_aid: 'Chithandizo choyamba',
      skin_care: 'Za khungu',
      medical_supplies: 'Zachipatala',
      beverages: 'Zakumwa',
      food: 'Zakudya',
      building: 'Zomangamanga',
      personal_care: 'Zodzisamalira',
      stationery: 'Stationery',
      everyday_goods: 'Zinthu zatsiku ndi tsiku',
      food_drinks: 'Zakudya ndi zakumwa',
      electronics: 'Electronics',
      other: 'Zina',
    },
    fields: {
      brand: { label: 'Brand', placeholder: 'e.g. Samsung' },
      model: { label: 'Model', placeholder: 'e.g. Spark 20' },
      storage_ram: { label: 'Storage ndi RAM', placeholder: 'e.g. 128GB / 4GB' },
      colour: { label: 'Mtundu', placeholder: 'e.g. Black' },
      condition: { label: 'Mawonekedwe', placeholder: 'Sankhani Zatsopano kapena Zakale' },
      imei_serial: { label: 'IMEI kapena serial', placeholder: 'e.g. 356789012345678' },
      size_spec: { label: 'Kukula kapena spec', placeholder: 'e.g. 50kg bag' },
      colour_finish: { label: 'Mtundu kapena finish', placeholder: 'e.g. Gloss white' },
      pack_size: { label: 'Kukula kwa pack', placeholder: 'e.g. 500g' },
      expiry_date: { label: 'Tsiku lotha', placeholder: 'e.g. 2027-06' },
      part_number: { label: 'Nambala ya part', placeholder: 'e.g. TOY-04465' },
      vehicle_make_model: { label: 'Make ndi model ya galimoto', placeholder: 'e.g. Toyota Hilux' },
      size: { label: 'Kukula', placeholder: 'e.g. M, 32, 8' },
      strength: { label: 'Strength', placeholder: 'e.g. 500mg' },
      batch_number: { label: 'Nambala ya batch', placeholder: 'e.g. BN-2045' },
      pack_carton_size: { label: 'Kukula kwa pack kapena carton', placeholder: 'e.g. 12 x 500ml' },
      size_colour: { label: 'Kukula kapena mtundu', placeholder: 'e.g. 1kg / Blue' },
      details: { label: 'Zambiri', placeholder: 'e.g. Zopangwa ndi manja, 20 pieces' },
    },
    fieldOptions: {
      new: 'Zatsopano',
      used: 'Zakale',
    },
  },
};

export function entryCategoryLabel(copy: BusinessEntryCopy, category: string | undefined): string {
  if (!category) return '';
  return (copy.categories as Record<string, string>)[category] ?? category;
}

export function entryFieldOptionLabel(copy: BusinessEntryCopy, option: string): string {
  return (copy.fieldOptions as Record<string, string>)[option] ?? option;
}

/** Turns saved item details into readable label/value pairs for display. */
export function entryDetailsEntries(
  copy: BusinessEntryCopy,
  config: BusinessEntryConfig,
  details: Record<string, string> | undefined
): Array<{ id: string; label: string; value: string }> {
  if (!details) return [];
  const out: Array<{ id: string; label: string; value: string }> = [];
  const seen = new Set<string>();
  for (const spec of config.fields) {
    const raw = details[spec.id];
    if (!raw) continue;
    seen.add(spec.id);
    out.push({
      id: spec.id,
      label: copy.fields[spec.id]?.label ?? spec.id,
      value: spec.kind === 'choice' ? entryFieldOptionLabel(copy, raw) : raw,
    });
  }
  for (const [key, raw] of Object.entries(details)) {
    if (seen.has(key) || !raw) continue;
    const spec = copy.fields[key as EntryFieldId];
    out.push({ id: key, label: spec?.label ?? key, value: raw });
  }
  return out;
}

/** Localized placeholder for a field, falling back to its copy. */
export function entryFieldCopy(copy: BusinessEntryCopy, field: BusinessEntryField): EntryFieldCopy {
  return (
    copy.fields[field.id] ?? {
      label: field.id,
      placeholder: '',
    }
  );
}
