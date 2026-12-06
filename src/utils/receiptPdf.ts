import { jsPDF } from 'jspdf';
import type { RwsLang } from '../data/rwsData';

export interface ActivationReceiptPdfInput {
  reference: string;
  dateLabel: string;
  agencyId?: string;
  agencyName: string;
  fullName: string;
  phone: string;
  bankOrRib?: string;
  packLabel?: string;
  packPriceMad?: number;
  packDurationDays?: number;
  lang: RwsLang;
}

export function downloadActivationReceiptPdf(input: ActivationReceiptPdfInput) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const left = 52;
  let y = 64;

  const packLabel = input.packLabel || '1 Mois';
  const packPriceMad = input.packPriceMad ?? 200;
  const packDurationDays = input.packDurationDays ?? 30;
  const planSummary = `Pack ${packLabel} — ${packPriceMad} DH (+${packDurationDays} jours)`;

  doc.setFillColor(17, 17, 17);
  doc.rect(0, 0, 595, 108, 'F');
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 104, 595, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('RWS CARS MAROC', left, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Activation Receipt — ${planSummary}`, left, y + 22);

  y = 144;
  doc.setTextColor(17, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Reference: ${input.reference}`, left, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Date: ${input.dateLabel}`, 410, y);

  y += 24;
  doc.setDrawColor(229, 229, 229);
  doc.line(left, y, 543, y);
  y += 22;

  const rows: [string, string][] = [
    ['Selected Pack', planSummary],
    ['Agency Name', input.agencyName],
    ...(input.agencyId ? [['Agency ID', input.agencyId] as [string, string]] : []),
    ['Owner Full Name', input.fullName],
    ['Phone / WhatsApp', input.phone],
    ['Sender Bank / Reference', input.bankOrRib || 'Not provided'],
    ['Beneficiary Bank', 'Attijariwafa bank — M. ERAQUI RAYANE'],
    ['RIB (24 digits)', '007 450 0004947000307958 93'],
  ];

  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text(label.toUpperCase(), left, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(17, 17, 17);
    doc.text(value, left, y);
    y += 22;
  }

  y += 8;
  doc.setFillColor(236, 253, 245);
  doc.rect(left, y, 491, 56, 'F');
  doc.setTextColor(6, 95, 70);
  doc.setFontSize(10);
  doc.text(
    'Send this receipt and transfer proof via WhatsApp to RWS CARS Admin (+212 603-420388).',
    left + 14,
    y + 22
  );
  doc.text(
    `Once verified, your access (+${packDurationDays} days) unlocks automatically in real time.`,
    left + 14,
    y + 40
  );

  doc.save(`RWS-CARS-Receipt-${input.reference}.pdf`);
}
