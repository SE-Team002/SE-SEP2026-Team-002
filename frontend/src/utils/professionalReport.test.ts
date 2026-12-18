import { describe, expect, it } from 'vitest';
import {
  buildExcelXml,
  buildReportHtml,
  escapeHtml,
  sheetsToCsv,
  type ProfessionalReportDoc,
} from './professionalReport';

const sample: ProfessionalReportDoc = {
  filename: 'mentorlink_executive_summary.html',
  title: 'Executive Summary',
  subtitle: 'Participation and delivery',
  audience: 'Programme administration',
  windowLabel: 'Current term',
  generatedAt: '18 Dec 2026',
  narrative: 'Six active pairs are running.',
  highlights: ['Attendance is 100%'],
  kpis: [{ label: 'Active pairs', value: '6' }],
  sections: [
    {
      heading: 'Pipeline',
      tables: [{ title: 'Pairs', columns: ['Status', 'Count'], rows: [['Active', '6']] }],
    },
  ],
  sheets: [{ name: 'Summary', columns: ['Metric', 'Value'], rows: [['Active pairs', 6]] }],
  confidentiality: 'Confidential',
};

describe('professionalReport', () => {
  it('escapes HTML in report fields', () => {
    expect(escapeHtml('<script>alert(1)</script>')).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt;',
    );
  });

  it('builds a branded HTML report with Excel and Google Sheets actions', () => {
    const html = buildReportHtml(
      { ...sample, title: 'Executive <Summary>' },
      'data:image/png;base64,abc',
    );
    expect(html).toContain('MentorLink');
    expect(html).toContain('Open in Excel');
    expect(html).toContain('Open in Google Sheets');
    expect(html).toContain('Executive &lt;Summary&gt;');
    expect(html).not.toContain('Executive <Summary>');
    expect(html).toContain('data:image/png;base64,abc');
  });

  it('builds a formatted Excel workbook and CSV from the same sheets', () => {
    const xml = buildExcelXml(sample);
    expect(xml).toContain('Excel.Sheet');
    expect(xml).toContain('MentorLink');
    expect(xml).toContain('Active pairs');
    const csv = sheetsToCsv(sample);
    expect(csv).toContain('MentorLink');
    expect(csv).toContain('Active pairs');
  });
});
