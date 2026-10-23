import type { GroupedReportRowDto } from './dto/grouped-report-response.dto';
// Quote separators/newlines and neutralize formulas when opened by spreadsheet software.
export function csvCell(value: string | number): string {
  let text = String(value);
  if (/^[\s\uFEFF]*[=+@-]/u.test(text) || /^[\t\r\n]/u.test(text))
    text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function reportCsv(rows: GroupedReportRowDto[]): string {
  const header = [
    'Kimlik',
    'Ad',
    'Kayıt sayısı',
    'İşlem adedi',
    'Bitmiş ürün adedi',
    'Sınıflandırılamayan kayıt',
    'Sınıflandırılamayan işlem adedi',
    'Hesaplama kapsamı',
  ];
  return (
    '\uFEFF' +
    [
      header,
      ...rows.map((r) => [
        r.id,
        r.name,
        r.recordCount,
        r.operationQuantity,
        r.finishedQuantity,
        r.unclassifiedRecordCount,
        r.unclassifiedOperationQuantity,
        r.completionCoverage,
      ]),
    ]
      .map((row) => row.map(csvCell).join(';'))
      .join('\r\n') +
    '\r\n'
  );
}
