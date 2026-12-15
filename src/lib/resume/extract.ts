import 'server-only';
import { extractText, getDocumentProxy } from 'unpdf';

export const MAX_RESUME_BYTES = 4 * 1024 * 1024; // stays under the 4.5 MB serverless request limit
export const MAX_EXTRACTED_CHARS = 120_000;

export class ResumeExtractionError extends Error {}

/** Minimum letters a text-based resume yields; image-only (scanned) PDFs yield almost none. */
export const MIN_RESUME_LETTERS = 40;

export const SCANNED_PDF_MESSAGE =
  'No readable text was found in this PDF. It looks like a scanned or image-only file, which SAARTHI cannot read. Export your resume as a text-based PDF (for example "Save as PDF" from Word or Google Docs) and upload it again.';

/** Rejects PDFs without a text layer instead of producing an empty or misleading analysis. */
export function assertReadableText(text: string): void {
  const letters = (text.match(/[A-Za-z]/g) ?? []).length;
  if (letters < MIN_RESUME_LETTERS) throw new ResumeExtractionError(SCANNED_PDF_MESSAGE);
}

/** Checks the PDF signature instead of trusting the file name or browser-provided MIME type. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
}

/** Extracts plain text from a PDF on the server. Scanned/image-only PDFs yield little or no text. */
export async function extractPdfText(bytes: Uint8Array): Promise<{ text: string; pageCount: number }> {
  if (!looksLikePdf(bytes)) throw new ResumeExtractionError('The file is not a valid PDF.');
  try {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    const pages = Array.isArray(text) ? text : [text];
    return { text: pages.join('\n\n').slice(0, MAX_EXTRACTED_CHARS), pageCount: totalPages };
  } catch {
    throw new ResumeExtractionError('The PDF could not be read. It may be encrypted or damaged.');
  }
}
