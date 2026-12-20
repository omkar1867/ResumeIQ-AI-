import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';
import type { ExtractedResume } from '../types/resume';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MIN_EXTRACTED_WORDS = 25;
export const MIN_EXTRACTED_CHARS = 120;

export class ResumeExtractionError extends Error {
  code:
    | 'INVALID_TYPE'
    | 'FILE_TOO_LARGE'
    | 'EMPTY_FILE'
    | 'SCANNED_PDF'
    | 'CORRUPTED_FILE';

  constructor(
    message: string,
    code: ResumeExtractionError['code']
  ) {
    super(message);
    this.name = 'ResumeExtractionError';
    this.code = code;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function detectFileType(file: File): 'PDF' | 'DOCX' | null {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    return 'PDF';
  }
  if (
    name.endsWith('.docx') ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'DOCX';
  }
  return null;
}

export async function extractResumeText(
  file: File,
  onProgress?: (stage: string) => void
): Promise<ExtractedResume> {
  const fileType = detectFileType(file);
  if (!fileType) {
    throw new ResumeExtractionError(
      'Unsupported file format. Please upload a PDF (.pdf) or Word document (.docx). Legacy .doc files should be saved as .docx or .pdf first.',
      'INVALID_TYPE'
    );
  }

  if (file.size === 0) {
    throw new ResumeExtractionError(
      'The selected file is empty (0 bytes). Please choose a valid resume file.',
      'EMPTY_FILE'
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new ResumeExtractionError(
      `File exceeds the 5 MB limit (${formatBytes(file.size)}). Please upload a smaller PDF or DOCX file.`,
      'FILE_TOO_LARGE'
    );
  }

  onProgress?.('Reading file locally in your browser...');
  const arrayBuffer = await file.arrayBuffer();

  let extractedText = '';
  let pageCount = 1;

  if (fileType === 'PDF') {
    try {
      onProgress?.('Parsing PDF pages with PDF.js...');
      const uint8 = new Uint8Array(arrayBuffer);
      // Verify basic PDF magic header (%PDF-)
      const header = String.fromCharCode(...uint8.slice(0, 5));
      if (header !== '%PDF-') {
        throw new ResumeExtractionError(
          'This file does not appear to be a valid PDF document. Please verify the file and try again.',
          'CORRUPTED_FILE'
        );
      }

      const loadingTask = pdfjsLib.getDocument({
        data: uint8,
        useSystemFonts: true,
      });
      const pdfDoc = await loadingTask.promise;
      pageCount = pdfDoc.numPages;

      const pageTexts: string[] = [];
      for (let i = 1; i <= pageCount; i++) {
        onProgress?.(`Extracting text from page ${i} of ${pageCount}...`);
        const page = await pdfDoc.getPage(i);
        const textContent = await page.getTextContent();

        let lastY: number | null = null;
        let lineBuffer = '';
        const lines: string[] = [];

        for (const item of textContent.items) {
          if ('str' in item) {
            const currentY = Array.isArray(item.transform)
              ? Math.round(item.transform[5])
              : null;
            if (lastY !== null && currentY !== null && Math.abs(currentY - lastY) > 4) {
              if (lineBuffer.trim()) {
                lines.push(lineBuffer.trim());
              }
              lineBuffer = item.str;
            } else {
              lineBuffer += (lineBuffer && !lineBuffer.endsWith(' ') && item.str ? ' ' : '') + item.str;
            }
            lastY = currentY;
            if ('hasEOL' in item && item.hasEOL && lineBuffer.trim()) {
              lines.push(lineBuffer.trim());
              lineBuffer = '';
              lastY = null;
            }
          }
        }
        if (lineBuffer.trim()) {
          lines.push(lineBuffer.trim());
        }
        pageTexts.push(lines.join('\n'));
      }

      extractedText = pageTexts
        .join('\n\n')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      if (extractedText.length < MIN_EXTRACTED_CHARS) {
        throw new ResumeExtractionError(
          'No selectable text was found in this PDF. It appears to be a scanned image, password-protected, or graphic-only PDF. ATS systems cannot read image-only resumes — please export a text-based PDF or upload a DOCX file.',
          'SCANNED_PDF'
        );
      }
    } catch (error) {
      if (error instanceof ResumeExtractionError) throw error;
      const msg = error instanceof Error ? error.message.toLowerCase() : '';
      if (msg.includes('password')) {
        throw new ResumeExtractionError(
          'This PDF is password-protected. Please remove the password protection before uploading.',
          'CORRUPTED_FILE'
        );
      }
      throw new ResumeExtractionError(
        'Could not read this PDF file. It may be corrupted or use an unsupported encoding. Try re-exporting it from Word or Google Docs.',
        'CORRUPTED_FILE'
      );
    }
  } else {
    try {
      onProgress?.('Extracting DOCX content with Mammoth.js...');
      const uint8 = new Uint8Array(arrayBuffer);
      // Verify ZIP magic bytes (PK) for DOCX
      if (uint8[0] !== 0x50 || uint8[1] !== 0x4b) {
        throw new ResumeExtractionError(
          'This file does not appear to be a valid DOCX archive. Legacy .doc files must be converted to .docx or .pdf first.',
          'CORRUPTED_FILE'
        );
      }

      const result = await mammoth.extractRawText({ arrayBuffer });
      extractedText = (result.value || '')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      pageCount = Math.max(1, Math.ceil(extractedText.length / 2600));
    } catch (error) {
      if (error instanceof ResumeExtractionError) throw error;
      throw new ResumeExtractionError(
        'Could not read this DOCX file. It may be corrupted or encrypted. Please try exporting a fresh copy.',
        'CORRUPTED_FILE'
      );
    }
  }

  const words = extractedText.split(/\s+/).filter(Boolean);
  if (extractedText.length < MIN_EXTRACTED_CHARS || words.length < MIN_EXTRACTED_WORDS) {
    throw new ResumeExtractionError(
      `Only ${words.length} words were extracted from this file. Please upload a complete, text-based resume (minimum ${MIN_EXTRACTED_WORDS} words) so the analysis is accurate.`,
      'SCANNED_PDF'
    );
  }

  return {
    fileName: file.name,
    fileType,
    fileSizeBytes: file.size,
    pageCount,
    wordCount: words.length,
    charCount: extractedText.length,
    text: extractedText,
    extractedAt: new Date().toISOString(),
  };
}
