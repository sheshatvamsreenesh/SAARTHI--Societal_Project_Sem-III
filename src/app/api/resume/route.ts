import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_COOKIE_NAME, isDemoCookieValue } from '../../../lib/auth/demo-mode';
import { extractPdfText, looksLikePdf, MAX_RESUME_BYTES, ResumeExtractionError } from '../../../lib/resume/extract';
import { normaliseResumeText, parseResumeText } from '../../../lib/resume/parse';
import { mapResume } from '../../../lib/workspace/account-data';
import { getAccountSession } from '../../../lib/workspace/session';

export const runtime = 'nodejs';

function fail(status: number, error: string) {
  return NextResponse.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function safeFileName(name: string): string {
  const cleaned = name.replace(/[^\w.\- ()]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120);
  return /\.pdf$/i.test(cleaned) ? cleaned : `${cleaned || 'resume'}.pdf`;
}

/**
 * Resume upload. Signed-in students: the PDF is stored in their private
 * folder of the `resumes` bucket (Storage RLS) and the extracted text and
 * parsed fields are saved. Demo workspace: the PDF is analysed in memory and
 * nothing is stored.
 */
export async function POST(request: NextRequest) {
  const session = await getAccountSession();
  const cookieStore = await cookies();
  const isDemo = !session && isDemoCookieValue(cookieStore.get(DEMO_COOKIE_NAME)?.value);
  if (!session && !isDemo) return fail(401, 'Please log in to upload a resume.');

  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_RESUME_BYTES + 64 * 1024) return fail(413, 'The file is larger than 4 MB.');

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, 'Upload a PDF file.');
  }
  const file = form.get('file');
  if (!(file instanceof File)) return fail(400, 'Upload a PDF file.');
  if (file.size === 0) return fail(400, 'The file is empty.');
  if (file.size > MAX_RESUME_BYTES) return fail(413, 'The file is larger than 4 MB.');

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLikePdf(bytes)) return fail(415, 'Only PDF resumes are supported. Export your resume as PDF and try again.');

  let extracted: { text: string; pageCount: number };
  try {
    extracted = await extractPdfText(bytes);
  } catch (error) {
    return fail(422, error instanceof ResumeExtractionError ? error.message : 'The PDF could not be read.');
  }
  const text = normaliseResumeText(extracted.text);
  const parsed = parseResumeText(text);
  const fileName = safeFileName(file.name || 'resume.pdf');

  if (isDemo || !session) {
    return NextResponse.json(
      {
        ok: true,
        stored: false,
        resume: {
          id: 'demo-upload',
          fileName,
          fileSize: file.size,
          pageCount: extracted.pageCount,
          createdAt: new Date().toISOString(),
          parsed,
        },
        text,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const storagePath = `${session.userId}/${randomUUID()}.pdf`;
  const upload = await session.supabase.storage.from('resumes').upload(storagePath, bytes, {
    contentType: 'application/pdf',
    upsert: false,
  });
  if (upload.error) return fail(502, 'The resume could not be stored. Check that the storage migration has been applied.');

  const { data, error } = await session.supabase
    .from('resumes')
    .insert({
      user_id: session.userId,
      storage_path: storagePath,
      file_name: fileName,
      file_size: file.size,
      page_count: extracted.pageCount,
      extracted_text: text,
      parsed,
    })
    .select('id, file_name, file_size, page_count, parsed, created_at')
    .single();
  if (error || !data) {
    await session.supabase.storage.from('resumes').remove([storagePath]);
    return fail(502, 'The resume could not be saved. Please try again.');
  }

  return NextResponse.json({ ok: true, stored: true, resume: mapResume(data) }, { headers: { 'Cache-Control': 'no-store' } });
}
