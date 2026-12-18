/** Colour tile and initials used to make products and customers easy to scan. */
const PRODUCT_COLORS = [
  '#0d9488',
  '#d97706',
  '#c2410c',
  '#0284c7',
  '#a16207',
  '#7c3aed',
  '#be185d',
  '#15803d',
];

const hash = (value: string) => {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
};

export function productVisual(name: string, id = ''): { letter: string; color: string } {
  const clean = name.trim();
  return {
    letter: (clean.charAt(0) || '?').toUpperCase(),
    color: PRODUCT_COLORS[hash(`${id}:${clean.toLowerCase()}`) % PRODUCT_COLORS.length],
  };
}

export function customerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}
