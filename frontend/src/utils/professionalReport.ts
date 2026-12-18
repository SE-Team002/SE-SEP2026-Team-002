export interface ReportKpi {
  label: string;
  value: string;
  hint?: string;
}

export interface ReportTable {
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface ReportSection {
  heading: string;
  body?: string;
  bullets?: string[];
  tables?: ReportTable[];
}

export interface ReportSheet {
  name: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface ProfessionalReportDoc {
  filename: string;
  title: string;
  subtitle: string;
  audience: string;
  windowLabel: string;
  generatedAt: string;
  narrative: string;
  highlights: string[];
  kpis: ReportKpi[];
  sections: ReportSection[];
  sheets: ReportSheet[];
  confidentiality: string;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csvSafe(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function xmlSafe(value: unknown): string {
  return escapeHtml(value);
}

function sheetName(name: string): string {
  return name.replace(/[\\/*?:[\]]/g, ' ').slice(0, 31) || 'Sheet';
}

export function sheetsToCsv(doc: ProfessionalReportDoc): string {
  const blocks: string[] = [
    ['MentorLink', doc.title].map(csvSafe).join(','),
    ['Window', doc.windowLabel].map(csvSafe).join(','),
    ['Generated at', doc.generatedAt].map(csvSafe).join(','),
    ['Narrative', doc.narrative].map(csvSafe).join(','),
    '',
  ];
  for (const sheet of doc.sheets) {
    blocks.push(csvSafe(sheet.name));
    blocks.push(sheet.columns.map(csvSafe).join(','));
    for (const row of sheet.rows) {
      blocks.push(row.map(csvSafe).join(','));
    }
    blocks.push('');
  }
  return `\uFEFF${blocks.join('\r\n')}`;
}

export function sheetsToTsv(doc: ProfessionalReportDoc): string {
  const lines = [`MentorLink\t${doc.title}`, `Window\t${doc.windowLabel}`, ''];
  const primary = doc.sheets[0];
  if (primary) {
    lines.push(primary.columns.join('\t'));
    for (const row of primary.rows) {
      lines.push(row.map((cell) => String(cell ?? '').replace(/\t/g, ' ')).join('\t'));
    }
  }
  return lines.join('\n');
}

function columnWidth(sheet: ReportSheet, index: number): number {
  let widest = String(sheet.columns[index] ?? '').length;
  for (const row of sheet.rows) {
    widest = Math.max(widest, String(row[index] ?? '').length);
  }
  return Math.min(320, Math.max(70, widest * 7 + 16));
}

export function buildExcelXml(doc: ProfessionalReportDoc): string {
  const infoRows = [
    ['MentorLink', doc.title],
    ['Report', doc.subtitle],
    ['Audience', doc.audience],
    ['Window', doc.windowLabel],
    ['Generated', doc.generatedAt],
    ['Summary', doc.narrative],
  ]
    .map(
      ([label, value]) =>
        `<Row><Cell ss:StyleID="Header"><Data ss:Type="String">${xmlSafe(label)}</Data></Cell>` +
        `<Cell ss:StyleID="Cell"><Data ss:Type="String">${xmlSafe(value)}</Data></Cell></Row>`,
    )
    .join('');

  const infoSheet =
    `<Worksheet ss:Name="Report Info"><Table ss:ExpandedColumnCount="2" ss:ExpandedRowCount="${6}">` +
    `<Column ss:Width="120"/><Column ss:Width="460"/>${infoRows}</Table></Worksheet>`;

  const worksheets = doc.sheets
    .map((sheet) => {
      const columns = sheet.columns
        .map((_, index) => `<Column ss:Width="${columnWidth(sheet, index)}"/>`)
        .join('');
      // Row 1 holds the column headings across A, B, C … in bold.
      const header =
        '<Row ss:StyleID="HeaderRow">' +
        sheet.columns
          .map(
            (column) =>
              `<Cell ss:StyleID="Header"><Data ss:Type="String">${xmlSafe(column)}</Data></Cell>`,
          )
          .join('') +
        '</Row>';
      const body = sheet.rows
        .map((row, index) => {
          const style = index % 2 === 0 ? 'Cell' : 'Alt';
          const cells = sheet.columns
            .map((_, col) => {
              const value = row[col];
              const numeric = typeof value === 'number' && Number.isFinite(value);
              return `<Cell ss:StyleID="${style}"><Data ss:Type="${
                numeric ? 'Number' : 'String'
              }">${numeric ? value : xmlSafe(value)}</Data></Cell>`;
            })
            .join('');
          return `<Row>${cells}</Row>`;
        })
        .join('');
      return (
        `<Worksheet ss:Name="${xmlSafe(sheetName(sheet.name))}">` +
        `<Table ss:ExpandedColumnCount="${sheet.columns.length}" ss:ExpandedRowCount="${
          sheet.rows.length + 1
        }">${columns}${header}${body}</Table>` +
        '<WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">' +
        '<FreezePanes/><FrozenNoSplit/><SplitHorizontal>1</SplitHorizontal>' +
        '<TopRowBottomPane>1</TopRowBottomPane><ActivePane>2</ActivePane></WorksheetOptions>' +
        '</Worksheet>'
      );
    })
    .join('');

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Center"/><Font ss:FontName="Calibri" ss:Size="11"/></Style>
  <Style ss:ID="Header"><Interior ss:Color="#059669" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Color="#FFFFFF" ss:Size="11"/><Alignment ss:Vertical="Center"/></Style>
  <Style ss:ID="HeaderRow"><Interior ss:Color="#059669" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Color="#FFFFFF"/></Style>
  <Style ss:ID="Cell"><Alignment ss:Vertical="Center" ss:WrapText="1"/></Style>
  <Style ss:ID="Alt"><Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:WrapText="1"/></Style>
 </Styles>
 ${infoSheet}
 ${worksheets}
</Workbook>`;
}

async function logoDataUrl(): Promise<string> {
  try {
    const response = await fetch('/logo.png?v=2');
    if (!response.ok) return '';
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

export function buildReportHtml(doc: ProfessionalReportDoc, logoSrc = ''): string {
  const kpiHtml = doc.kpis
    .map(
      (kpi) => `<article class="kpi"><p class="kpi-label">${escapeHtml(kpi.label)}</p><p class="kpi-value">${escapeHtml(
        kpi.value,
      )}</p>${kpi.hint ? `<p class="kpi-hint">${escapeHtml(kpi.hint)}</p>` : ''}</article>`,
    )
    .join('');

  const highlightHtml = doc.highlights.map((item) => `<li>${escapeHtml(item)}</li>`).join('');

  const sectionHtml = doc.sections
    .map((section) => {
      const bullets = section.bullets?.length
        ? `<ul>${section.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
        : '';
      const tables = (section.tables || [])
        .map((table) => {
          const head = table.columns.map((column) => `<th>${escapeHtml(column)}</th>`).join('');
          const rows = table.rows.length
            ? table.rows
                .map(
                  (row) =>
                    `<tr>${table.columns
                      .map((_, index) => `<td>${escapeHtml(row[index] ?? '')}</td>`)
                      .join('')}</tr>`,
                )
                .join('')
            : `<tr><td colspan="${table.columns.length}">No records in this section.</td></tr>`;
          return `<h3>${escapeHtml(table.title)}</h3><div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
        })
        .join('');
      return `<section class="block"><h2>${escapeHtml(section.heading)}</h2>${
        section.body ? `<p>${escapeHtml(section.body)}</p>` : ''
      }${bullets}${tables}</section>`;
    })
    .join('');

  const payload = JSON.stringify({
    filename: doc.filename,
    title: doc.title,
    subtitle: doc.subtitle,
    windowLabel: doc.windowLabel,
    generatedAt: doc.generatedAt,
    narrative: doc.narrative,
    sheets: doc.sheets,
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(doc.title)} · MentorLink</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Inter, "Segoe UI", sans-serif; background: #f4f7f5; color: #10231c; }
    .toolbar { position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; padding: 12px 20px; background: #0b3d2e; color: white; }
    .toolbar strong { letter-spacing: 0.04em; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    button { border: 0; border-radius: 999px; padding: 8px 14px; font-weight: 700; cursor: pointer; }
    .btn-light { background: #ecfdf5; color: #065f46; }
    .btn-gold { background: #f5c451; color: #1f2933; }
    .status { width: 100%; font-size: 12px; opacity: 0.9; }
    .page { max-width: 980px; margin: 24px auto 48px; background: white; border-radius: 24px; overflow: hidden; box-shadow: 0 18px 50px rgba(16, 35, 28, 0.08); }
    header.hero { display: flex; gap: 16px; align-items: center; padding: 28px 32px; background: linear-gradient(135deg, #065f46, #059669); color: white; }
    header.hero img { width: 72px; height: 52px; object-fit: contain; background: rgba(255,255,255,0.12); border-radius: 12px; padding: 4px; }
    .brand { font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; opacity: 0.85; }
    h1 { margin: 4px 0 6px; font-size: 28px; }
    .meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px; }
    .pill { background: rgba(255,255,255,0.16); border-radius: 999px; padding: 4px 10px; }
    main { padding: 28px 32px 36px; }
    .narrative { font-size: 15px; line-height: 1.6; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin: 20px 0; }
    .kpi { border: 1px solid #d1fae5; border-radius: 16px; padding: 12px 14px; background: #f0fdf4; }
    .kpi-label { margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #047857; font-weight: 700; }
    .kpi-value { margin: 6px 0 0; font-size: 24px; font-weight: 800; }
    .kpi-hint { margin: 4px 0 0; font-size: 12px; color: #4b635a; }
    .block { margin-top: 28px; }
    h2 { margin: 0 0 10px; font-size: 18px; color: #065f46; }
    h3 { margin: 16px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #3f5d52; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { background: #065f46; color: white; text-align: left; padding: 8px 10px; }
    td { border-bottom: 1px solid #e5efe9; padding: 8px 10px; vertical-align: top; }
    tr:nth-child(even) td { background: #f7fbf8; }
    .table-wrap { overflow-x: auto; border: 1px solid #dce8e1; border-radius: 12px; }
    footer { padding: 16px 32px 24px; color: #5b7268; font-size: 12px; }
    @media print { .toolbar { display: none; } body { background: white; } .page { box-shadow: none; margin: 0; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <strong>MentorLink report</strong>
    <div class="actions">
      <button class="btn-light" type="button" onclick="window.print()">Print / PDF</button>
      <button class="btn-gold" type="button" onclick="openExcel()">Open in Excel</button>
      <button class="btn-light" type="button" onclick="openSheets()">Open in Google Sheets</button>
    </div>
    <div class="status" id="status">Use Excel or Google Sheets if you want the same figures in a spreadsheet.</div>
  </div>
  <article class="page">
    <header class="hero">
      ${logoSrc ? `<img src="${logoSrc}" alt="MentorLink logo" />` : ''}
      <div>
        <div class="brand">MentorLink · IIT Madras BS</div>
        <h1>${escapeHtml(doc.title)}</h1>
        <p>${escapeHtml(doc.subtitle)}</p>
        <div class="meta">
          <span class="pill">${escapeHtml(doc.audience)}</span>
          <span class="pill">${escapeHtml(doc.windowLabel)}</span>
          <span class="pill">Generated ${escapeHtml(doc.generatedAt)}</span>
        </div>
      </div>
    </header>
    <main>
      <p class="narrative">${escapeHtml(doc.narrative)}</p>
      ${highlightHtml ? `<ul>${highlightHtml}</ul>` : ''}
      <div class="kpis">${kpiHtml}</div>
      ${sectionHtml}
    </main>
    <footer>${escapeHtml(doc.confidentiality)}</footer>
  </article>
  <script>
    const REPORT = ${payload};
    function csvSafe(value) {
      let text = value === null || value === undefined ? '' : String(value);
      if (/^[=+\\-@\\t\\r]/.test(text)) text = "'" + text;
      if (/[",\\n\\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
      return text;
    }
    function downloadBlob(filename, blob) {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
    }
    function escapeXml(value) {
      return String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }
    function columnWidth(sheet, index) {
      var widest = String(sheet.columns[index] == null ? '' : sheet.columns[index]).length;
      sheet.rows.forEach(function (row) {
        widest = Math.max(widest, String(row[index] == null ? '' : row[index]).length);
      });
      return Math.min(320, Math.max(70, widest * 7 + 16));
    }
    function excelXml() {
      var info = [['MentorLink', REPORT.title], ['Report', REPORT.subtitle], ['Window', REPORT.windowLabel], ['Generated', REPORT.generatedAt], ['Summary', REPORT.narrative]].map(function (pair) {
        return '<Row><Cell ss:StyleID="Header"><Data ss:Type="String">' + escapeXml(pair[0]) + '</Data></Cell><Cell ss:StyleID="Cell"><Data ss:Type="String">' + escapeXml(pair[1]) + '</Data></Cell></Row>';
      }).join('');
      var infoSheet = '<Worksheet ss:Name="Report Info"><Table ss:ExpandedColumnCount="2"><Column ss:Width="120"/><Column ss:Width="460"/>' + info + '</Table></Worksheet>';
      var sheets = (REPORT.sheets || []).map(function (sheet) {
        var cols = sheet.columns.map(function (_, index) { return '<Column ss:Width="' + columnWidth(sheet, index) + '"/>'; }).join('');
        // Headings go across the first row (A1, B1, C1 …) in bold.
        var header = '<Row ss:StyleID="HeaderRow">' + sheet.columns.map(function (column) {
          return '<Cell ss:StyleID="Header"><Data ss:Type="String">' + escapeXml(column) + '</Data></Cell>';
        }).join('') + '</Row>';
        var rows = sheet.rows.map(function (row, index) {
          var style = index % 2 === 0 ? 'Cell' : 'Alt';
          var cells = sheet.columns.map(function (_, col) {
            var value = row[col];
            var numeric = typeof value === 'number' && isFinite(value);
            return '<Cell ss:StyleID="' + style + '"><Data ss:Type="' + (numeric ? 'Number' : 'String') + '">' + (numeric ? value : escapeXml(value)) + '</Data></Cell>';
          }).join('');
          return '<Row>' + cells + '</Row>';
        }).join('');
        return '<Worksheet ss:Name="' + escapeXml(String(sheet.name || 'Sheet').slice(0, 31)) + '">' +
          '<Table ss:ExpandedColumnCount="' + sheet.columns.length + '" ss:ExpandedRowCount="' + (sheet.rows.length + 1) + '">' + cols + header + rows + '</Table>' +
          '<WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><FrozenNoSplit/><SplitHorizontal>1</SplitHorizontal><TopRowBottomPane>1</TopRowBottomPane><ActivePane>2</ActivePane></WorksheetOptions></Worksheet>';
      }).join('');
      return '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>' +
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet" xmlns:html="http://www.w3.org/TR/REC-html40">' +
        '<Styles><Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Center"/><Font ss:FontName="Calibri" ss:Size="11"/></Style>' +
        '<Style ss:ID="Header"><Interior ss:Color="#059669" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Color="#FFFFFF" ss:Size="11"/></Style>' +
        '<Style ss:ID="HeaderRow"><Interior ss:Color="#059669" ss:Pattern="Solid"/><Font ss:Bold="1" ss:Color="#FFFFFF"/></Style>' +
        '<Style ss:ID="Cell"><Alignment ss:Vertical="Center" ss:WrapText="1"/></Style>' +
        '<Style ss:ID="Alt"><Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:WrapText="1"/></Style></Styles>' + infoSheet + sheets + '</Workbook>';
    }
    function workbookCsv() {
      var lines = [
        ['MentorLink', REPORT.title].map(csvSafe).join(','),
        ['Window', REPORT.windowLabel].map(csvSafe).join(','),
        ['Generated at', REPORT.generatedAt].map(csvSafe).join(','),
        ''
      ];
      (REPORT.sheets || []).forEach(function (sheet) {
        lines.push(csvSafe(sheet.name));
        lines.push(sheet.columns.map(csvSafe).join(','));
        sheet.rows.forEach(function (row) { lines.push(row.map(csvSafe).join(',')); });
        lines.push('');
      });
      return '\\uFEFF' + lines.join('\\r\\n');
    }
    function combinedTsv() {
      var blocks = [];
      (REPORT.sheets || []).forEach(function (sheet) {
        var lines = [sheet.name];
        lines.push(sheet.columns.join('\\t'));
        sheet.rows.forEach(function (row) {
          lines.push(row.map(function (cell) { return String(cell == null ? '' : cell).replace(/\\t/g, ' ').replace(/\\r?\\n/g, ' '); }).join('\\t'));
        });
        blocks.push(lines.join('\\n'));
      });
      return blocks.join('\\n\\n');
    }
    function setStatus(text) {
      var node = document.getElementById('status');
      if (node) node.textContent = text;
    }
    function openExcel() {
      downloadBlob(REPORT.filename.replace(/\\.html$/i, '') + '.xls', new Blob([excelXml()], { type: 'application/vnd.ms-excel' }));
      setStatus('Formatted Excel workbook downloaded. Headings are the bold top row; each record is its own row. Open the .xls file in Microsoft Excel.');
    }
    async function openSheets() {
      var copied = false;
      try { await navigator.clipboard.writeText(combinedTsv()); copied = true; } catch (err) { copied = false; }
      downloadBlob(REPORT.filename.replace(/\\.html$/i, '') + '.csv', new Blob([workbookCsv()], { type: 'text/csv;charset=utf-8;' }));
      window.open('https://sheets.new', '_blank', 'noopener');
      setStatus(copied
        ? 'All tables were copied to your clipboard and a CSV was downloaded. In the blank Google Sheet, click cell A1 and press Ctrl+V (Cmd+V on Mac) to paste every table.'
        : 'A CSV was downloaded. In the blank Google Sheet, use File → Import → Upload and choose that CSV to load the data.');
    }
  </script>
</body>
</html>`;
}

export async function openProfessionalReport(doc: ProfessionalReportDoc): Promise<void> {
  const html = buildReportHtml(doc, await logoDataUrl());
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, '_blank', 'noopener');
  if (!opened) {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = doc.filename.endsWith('.html') ? doc.filename : `${doc.filename}.html`;
    anchor.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
