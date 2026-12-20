import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { JobMatchResult, ResumeAnalysis } from '../types/resume';

function getLastTableY(doc: jsPDF, fallback: number): number {
  const withAuto = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return withAuto.lastAutoTable?.finalY ?? fallback;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function generatePdfReport(
  analysis: ResumeAnalysis,
  jobMatch?: JobMatchResult | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  const NAVY = [15, 23, 42] as const;
  const SLATE_TEXT = [51, 65, 85] as const;
  const MUTED = [100, 116, 139] as const;
  const BLUE = [37, 99, 235] as const;
  const VIOLET = [109, 40, 217] as const;
  const BORDER = [226, 232, 240] as const;
  const SURFACE = [248, 250, 252] as const;
  const GREEN = [22, 163, 74] as const;
  const AMBER = [217, 119, 6] as const;
  const RED = [220, 38, 38] as const;

  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 48;
    }
  };

  const drawSectionHeading = (num: string, title: string) => {
    ensureSpace(44);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...BLUE);
    doc.text(num, margin, y);
    doc.setTextColor(...NAVY);
    doc.text(title, margin + 22, y);
    y += 7;
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const drawBulletList = (items: string[], dotColor: readonly [number, number, number]) => {
    if (!items.length) {
      ensureSpace(20);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9.5);
      doc.setTextColor(...MUTED);
      doc.text('None noted in this evaluation.', margin + 4, y);
      y += 16;
      return;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    for (const item of items) {
      const wrapped = doc.splitTextToSize(item, contentWidth - 18) as string[];
      ensureSpace(wrapped.length * 13 + 6);
      doc.setFillColor(...dotColor);
      doc.circle(margin + 5, y - 3, 2, 'F');
      doc.setTextColor(...SLATE_TEXT);
      doc.text(wrapped, margin + 15, y);
      y += wrapped.length * 13 + 4;
    }
    y += 6;
  };

  // --- Cover Banner ---
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 128, 'F');

  // Subtle accent line under header
  doc.setFillColor(...BLUE);
  doc.rect(0, 128, pageWidth * 0.65, 3, 'F');
  doc.setFillColor(...VIOLET);
  doc.rect(pageWidth * 0.65, 128, pageWidth * 0.35, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text('ResumeIQ AI', margin, 52);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(191, 219, 254);
  doc.text('ATS Compatibility & Resume Audit Report', margin, 72);

  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(`File: ${analysis.fileName}`, margin, 96);
  doc.text(
    `Analyzed: ${formatDate(analysis.analyzedAt)}  |  ${analysis.fileType}  |  ${analysis.wordCount} words`,
    margin,
    110
  );

  // Score box on right of header
  const scoreBoxW = 104;
  const scoreBoxH = 74;
  const scoreBoxX = pageWidth - margin - scoreBoxW;
  doc.setFillColor(23, 35, 59);
  doc.roundedRect(scoreBoxX, 28, scoreBoxW, scoreBoxH, 8, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(255, 255, 255);
  doc.text(`${analysis.overallScore}`, scoreBoxX + scoreBoxW / 2, 62, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(191, 219, 254);
  doc.text('EST. SCORE / 100', scoreBoxX + scoreBoxW / 2, 78, {
    align: 'center',
  });
  doc.setFontSize(7.5);
  doc.setTextColor(226, 232, 240);
  doc.text(analysis.scoreBand.toUpperCase(), scoreBoxX + scoreBoxW / 2, 92, {
    align: 'center',
  });

  y = 158;

  // Disclaimer strip
  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(margin, y, contentWidth, 34, 4, 4, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  const disclaimer =
    'Note: This is an estimated ATS compatibility score produced by AI analysis of your uploaded document. It does not represent a proprietary score from any specific ATS vendor and is not a hiring guarantee.';
  const dLines = doc.splitTextToSize(disclaimer, contentWidth - 20) as string[];
  doc.text(dLines, margin + 10, y + 13);
  y += 50;

  // Executive Summary
  drawSectionHeading('01', 'Executive Summary');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...SLATE_TEXT);
  const metaLine = `Detected Target Profile: ${analysis.detectedRole}  ·  Experience Level: ${analysis.experienceLevel}`;
  doc.setFont('helvetica', 'bold');
  doc.text(metaLine, margin, y);
  y += 15;
  doc.setFont('helvetica', 'normal');
  const sumLines = doc.splitTextToSize(analysis.executiveSummary, contentWidth) as string[];
  doc.text(sumLines, margin, y);
  y += sumLines.length * 13 + 14;

  // Category Breakdown with Vector Bar Chart
  drawSectionHeading('02', 'Category Score Breakdown (100 Points Total)');
  ensureSpace(148);
  const chartLabelW = 148;
  const barMaxW = contentWidth - chartLabelW - 60;
  for (const cat of analysis.categories) {
    const pct = cat.maxScore > 0 ? cat.score / cat.maxScore : 0;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text(cat.label, margin, y + 4);

    // Track
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(margin + chartLabelW, y - 5, barMaxW, 10, 3, 3, 'F');

    // Fill
    const fillColor: readonly [number, number, number] =
      pct >= 0.75 ? GREEN : pct >= 0.5 ? BLUE : AMBER;
    doc.setFillColor(...fillColor);
    const fillW = Math.max(4, barMaxW * pct);
    doc.roundedRect(margin + chartLabelW, y - 5, fillW, 10, 3, 3, 'F');

    // Numeric label
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text(
      `${cat.score} / ${cat.maxScore}`,
      pageWidth - margin,
      y + 4,
      { align: 'right' }
    );
    y += 20;
  }
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Category', 'Score', 'Max', 'Audit Notes']],
    body: analysis.categories.map((c) => [
      c.label,
      String(c.score),
      String(c.maxScore),
      c.feedback,
    ]),
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [51, 65, 85],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 120, fontStyle: 'bold', textColor: [15, 23, 42] },
      1: { cellWidth: 38, halign: 'right' },
      2: { cellWidth: 36, halign: 'right' },
      3: { cellWidth: 'auto' },
    },
  });
  y = getLastTableY(doc, y + 60) + 22;

  // Strengths
  drawSectionHeading('03', 'Resume Strengths');
  drawBulletList(analysis.strengths, GREEN);

  // Weaknesses
  drawSectionHeading('04', 'Resume Weaknesses');
  drawBulletList(analysis.weaknesses, RED);

  // Missing Keywords & Sections
  drawSectionHeading('05', 'Missing Keywords & Sections');
  if (analysis.missingSections.length) {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text('Missing Sections:', margin, y);
    y += 13;
    doc.setFont('helvetica', 'normal');
    const msText = doc.splitTextToSize(analysis.missingSections.join(', '), contentWidth) as string[];
    doc.setTextColor(...SLATE_TEXT);
    doc.text(msText, margin, y);
    y += msText.length * 13 + 8;
  }
  ensureSpace(28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  doc.text('Missing or Underrepresented Keywords:', margin, y);
  y += 13;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...SLATE_TEXT);
  const kwText = analysis.missingKeywords.length
    ? analysis.missingKeywords.join('  ·  ')
    : 'No major keyword gaps flagged.';
  const kwLines = doc.splitTextToSize(kwText, contentWidth) as string[];
  ensureSpace(kwLines.length * 13 + 10);
  doc.text(kwLines, margin, y);
  y += kwLines.length * 13 + 16;

  // Formatting Feedback
  drawSectionHeading('06', 'Formatting & Readability Feedback');
  if (analysis.formattingIssues.length) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Severity', 'Issue', 'Recommended Fix']],
      body: analysis.formattingIssues.map((i) => [
        i.severity.toUpperCase(),
        i.excerpt ? `${i.issue}\n"${i.excerpt}"` : i.issue,
        i.suggestion,
      ]),
      styles: { fontSize: 8.5, cellPadding: 6, textColor: [51, 65, 85] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
      columnStyles: {
        0: { cellWidth: 62, fontStyle: 'bold' },
        1: { cellWidth: 190 },
        2: { cellWidth: 'auto' },
      },
    });
    y = getLastTableY(doc, y + 50) + 18;
  } else {
    drawBulletList(['No significant formatting issues were detected from the extracted text.'], GREEN);
  }

  // Grammar Feedback
  drawSectionHeading('07', 'Grammar, Action Verbs & Quantification');
  if (analysis.actionVerbFeedback) {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text('Action Verbs:', margin, y);
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_TEXT);
    const avLines = doc.splitTextToSize(analysis.actionVerbFeedback, contentWidth) as string[];
    ensureSpace(avLines.length * 13 + 6);
    doc.text(avLines, margin, y);
    y += avLines.length * 13 + 10;
  }
  if (analysis.quantificationFeedback) {
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text('Quantifiable Achievements:', margin, y);
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_TEXT);
    const qLines = doc.splitTextToSize(analysis.quantificationFeedback, contentWidth) as string[];
    ensureSpace(qLines.length * 13 + 6);
    doc.text(qLines, margin, y);
    y += qLines.length * 13 + 12;
  }
  if (analysis.grammarIssues.length) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Severity', 'Grammar / Clarity Issue', 'Suggestion']],
      body: analysis.grammarIssues.map((g) => [
        g.severity.toUpperCase(),
        g.excerpt ? `${g.issue}\n"${g.excerpt}"` : g.issue,
        g.suggestion,
      ]),
      styles: { fontSize: 8.5, cellPadding: 6, textColor: [51, 65, 85] },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
      columnStyles: {
        0: { cellWidth: 62, fontStyle: 'bold' },
        1: { cellWidth: 190 },
        2: { cellWidth: 'auto' },
      },
    });
    y = getLastTableY(doc, y + 50) + 18;
  } else {
    drawBulletList(['No notable spelling or grammar errors were flagged.'], GREEN);
  }

  // AI Improvement Recommendations
  drawSectionHeading('08', 'AI Improvement Recommendations');
  drawBulletList(analysis.recommendations, BLUE);

  // Job Description Match (if supplied)
  if (jobMatch) {
    drawSectionHeading('09', `Job Description Match — ${jobMatch.matchPercentage}% Alignment`);
    ensureSpace(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text(`Target Role: ${jobMatch.jobTitleDetected}`, margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_TEXT);
    const jmSum = doc.splitTextToSize(jobMatch.summary, contentWidth) as string[];
    ensureSpace(jmSum.length * 13 + 12);
    doc.text(jmSum, margin, y);
    y += jmSum.length * 13 + 12;

    if (jobMatch.matchingSkills.length) {
      ensureSpace(24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...GREEN);
      doc.text('Demonstrated Matching Skills:', margin, y);
      y += 12;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...SLATE_TEXT);
      const ms = doc.splitTextToSize(jobMatch.matchingSkills.join('  ·  '), contentWidth) as string[];
      doc.text(ms, margin, y);
      y += ms.length * 13 + 10;
    }

    if (jobMatch.missingSkills.length) {
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Skill / Requirement', 'Priority', 'Status', 'Guidance']],
        body: jobMatch.missingSkills.map((s) => [
          s.skill,
          s.category,
          s.status === 'needs_evidence' ? 'Needs Evidence' : 'Not Mentioned',
          s.advice,
        ]),
        styles: { fontSize: 8.5, cellPadding: 5.5, textColor: [51, 65, 85] },
        headStyles: { fillColor: [109, 40, 217], textColor: [255, 255, 255] },
      });
      y = getLastTableY(doc, y + 50) + 18;
    }

    if (jobMatch.experienceGaps.length) {
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...NAVY);
      doc.text('Experience Gaps:', margin, y);
      y += 12;
      drawBulletList(jobMatch.experienceGaps, AMBER);
    }

    if (jobMatch.suggestedChanges.length) {
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...NAVY);
      doc.text('Suggested Resume Adjustments:', margin, y);
      y += 12;
      drawBulletList(jobMatch.suggestedChanges, VIOLET);
    }
  }

  // Final Improvement Checklist
  drawSectionHeading(jobMatch ? '10' : '09', 'Final Improvement Checklist');
  for (const item of analysis.finalChecklist) {
    const wrapped = doc.splitTextToSize(item, contentWidth - 22) as string[];
    ensureSpace(wrapped.length * 13 + 8);
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.9);
    doc.rect(margin + 2, y - 8, 9, 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...SLATE_TEXT);
    doc.text(wrapped, margin + 18, y);
    y += wrapped.length * 13 + 5;
  }

  // Footer page numbering on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      'ResumeIQ AI  ·  Analyze smarter. Score higher. Get hired.  ·  Private local report',
      margin,
      pageHeight - 20
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 20, {
      align: 'right',
    });
  }

  const safeBase = analysis.fileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 48);
  doc.save(`ResumeIQ_Report_${safeBase || 'Resume'}.pdf`);
}
