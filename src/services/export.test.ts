import { describe, expect, it } from 'vitest';
import { csvCell, ledgerCsv } from './export';

describe('spreadsheet exports', () => {
  it('quotes separators and neutralizes formula-like user text without corrupting numeric negatives', () => {
    expect(csvCell('=CMD("bad")')).toBe('"\'=CMD(""bad"")"');
    expect(csvCell('  +SUM(A1)')).toBe('"\'  +SUM(A1)"');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell(-2)).toBe('"-2"');
  });
  it('includes item category and details in the products export', () => {
    const csv = ledgerCsv('products', {
      items: [
        {
          id: 'p1',
          shopId: 's1',
          name: 'Tecno Spark',
          category: 'phones_new',
          details: { brand: 'Tecno', condition: 'new' },
          buyingPrice: 50,
          sellingPrice: 80,
          quantity: 2,
          lowStockThreshold: 1,
          createdAt: '2026-10-23T10:00:00.000Z',
          updatedAt: '2026-10-23T10:00:00.000Z',
        },
      ],
      sales: [],
      customers: [],
      creditPayments: [],
      stockMovements: [],
    });
    expect(csv).toContain('"Category"');
    expect(csv).toContain('"Details"');
    expect(csv).toContain('"phones_new"');
    expect(csv).toContain('Tecno');
  });

  it('exports a useful header even for an empty ledger', () => {
    const csv = ledgerCsv('credit', {
      items: [],
      sales: [],
      customers: [],
      creditPayments: [],
      stockMovements: [],
    });
    expect(csv).toContain('"Customer"');
    expect(csv).toContain('"Payment method"');
  });
});
