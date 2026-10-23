import { csvCell, reportCsv } from './report-csv';
describe('Report CSV', () => {
  it('neutralizes spreadsheet formulas including whitespace prefixes', () => {
    for (const value of [
      '=1+1',
      '+SUM(A1)',
      '-2+3',
      '@SUM(A1)',
      '  =1+1',
      '\ttext',
      '\ntext',
    ])
      expect(csvCell(value)).toBe('"\'' + value + '"');
  });
  it('quotes delimiters, double quotes and multiline names with UTF-8 BOM', () => {
    expect(csvCell('Ali; "Usta"\nVardiya')).toBe('"Ali; ""Usta""\nVardiya"');
    expect(reportCsv([])).toMatch(/^\uFEFF"Kimlik";/u);
    expect(reportCsv([])).toContain('Bitmiş ürün adedi');
  });
});
