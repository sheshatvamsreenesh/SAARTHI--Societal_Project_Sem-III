import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractPdfText, looksLikePdf, ResumeExtractionError, SCANNED_PDF_MESSAGE } from '../src/lib/resume/extract';
import { parseResumeText } from '../src/lib/resume/parse';
import { blankPdf, fixture, NOW, parsePdf, scannedPdf, textPdf } from './helpers';

describe('sample resume (fictional fixture PDF)', async () => {
  const { parsed } = await parsePdf(fixture('sample-resume.pdf'));

  it('reads personal details', () => {
    assert.equal(parsed.candidateName, 'Aarav Sharma');
    assert.equal(parsed.email, 'aarav.sharma.sample@gmail.com');
    assert.equal(parsed.phone, '+91 98765 43210');
    assert.equal(parsed.location, 'Bengaluru, Karnataka, India');
    assert.match(parsed.linkedinUrl ?? '', /linkedin\.com\/in\/aarav-sharma-sample/);
    assert.match(parsed.githubUrl ?? '', /github\.com\/aarav-sample/);
    assert.equal(parsed.portfolioUrl, '', 'an email domain is not a portfolio');
  });

  it('finds exactly two qualifications, with no duplicates', () => {
    assert.equal(parsed.education.length, 2);
  });

  it('reads the degree with its institution, location, years and CGPA', () => {
    const be = parsed.education[0];
    assert.equal(be.degree, 'Bachelor of Engineering in Computer Science and Engineering');
    assert.equal(be.qualification, 'Bachelor of Engineering');
    assert.equal(be.specialization, 'Computer Science and Engineering');
    assert.equal(be.level, 'undergraduate');
    assert.equal(be.institution, 'Northview Institute of Technology');
    assert.equal(be.location, 'Bengaluru, Karnataka');
    assert.equal(be.startYear, '2023');
    assert.equal(be.graduationYear, '2027');
    assert.equal(be.expected, true);
    assert.equal(be.cgpa, '8.6/10.0');
    assert.equal(be.percentage, '');
  });

  it('attaches the school to Class XII and never lists it as its own qualification', () => {
    const xii = parsed.education[1];
    assert.equal(xii.degree, 'Class XII – Science');
    assert.equal(xii.level, 'class_xii');
    assert.equal(xii.institution, 'Green Valley Senior Secondary School');
    assert.equal(xii.location, 'Guwahati, Assam');
    assert.equal(xii.graduationYear, '2023');
    assert.equal(xii.percentage, '88%');
    assert.equal(xii.cgpa, '');
    const mentions = parsed.education.filter((e) => /green valley/i.test(`${e.degree} ${e.institution}`));
    assert.equal(mentions.length, 1, 'the school appears exactly once');
    assert.ok(parsed.education.every((e) => !/school|institute|college|university/i.test(e.degree)), 'no institution is a qualification');
  });

  it('extracts every listed technical skill (normalised)', () => {
    const skills = parsed.skills.map((s) => s.skill);
    for (const expected of ['Python', 'JavaScript', 'C', 'HTML5', 'CSS3', 'React', 'Responsive Web Design', 'Node.js', 'REST APIs', 'Git', 'GitHub', 'VS Code', 'Data Structures', 'OOP', 'DBMS', 'SQL']) {
      assert.ok(skills.includes(expected), `missing skill ${expected}`);
    }
    assert.ok(!skills.includes('Java'), 'JavaScript must not produce Java');
    assert.ok(!skills.includes('C++'));
    assert.ok(!skills.includes('TypeScript'));
    assert.ok(!skills.includes('Angular'));
  });

  it('keeps skill categories and the original wording ("Basic SQL")', () => {
    const cats = parsed.skillsByCategory ?? {};
    assert.deepEqual(cats['Programming languages'], ['Python', 'JavaScript', 'C']);
    assert.deepEqual(cats['Frontend'], ['HTML5', 'CSS3', 'React', 'Responsive Web Design']);
    assert.deepEqual(cats['Backend'], ['Node.js', 'REST APIs']);
    assert.deepEqual(cats['Developer tools'], ['Git', 'GitHub', 'VS Code']);
    assert.deepEqual(cats['Core CS concepts'], ['Data Structures', 'OOP', 'DBMS', 'SQL (basic)']);
    const sql = parsed.skillEvidence?.find((e) => e.skill === 'SQL' && e.source === 'skills');
    assert.equal(sql?.matchedText, 'Basic SQL');
    assert.match(sql?.evidence ?? '', /Core Concepts: Data Structures, OOP, DBMS, Basic SQL/);
  });

  it('reads projects with their technologies', () => {
    const projects = parsed.projectEntries ?? [];
    assert.equal(projects.length, 2);
    assert.equal(projects[0].title, 'TaskFlow');
    assert.deepEqual(projects[0].technologies, ['React', 'JavaScript', 'CSS3']);
    assert.equal(projects[1].title, 'CampusConnect');
    assert.deepEqual(projects[1].technologies, ['HTML5', 'CSS3', 'JavaScript', 'Node.js']);
  });

  it('reads the internship as work experience (projects are not experience)', () => {
    const exp = parsed.experienceEntries ?? [];
    assert.equal(exp.length, 1);
    assert.equal(exp[0].title, 'Frontend Development Intern');
    assert.equal(exp[0].company, 'BrightByte Technologies');
    assert.equal(exp[0].duration, 'May 2026 – July 2026');
    assert.equal(exp[0].months, 3);
    assert.ok(exp[0].technologies.includes('React'));
    assert.ok(!exp.some((x) => /taskflow|campusconnect/i.test(`${x.title} ${x.company}`)));
  });

  it('reads certifications with issuer and year', () => {
    assert.deepEqual(
      (parsed.certifications ?? []).map((c) => [c.name, c.issuer, c.year]),
      [
        ['Responsive Web Design', 'freeCodeCamp', '2025'],
        ['Python for Everybody', 'Coursera', '2024'],
      ]
    );
  });

  it('records where each skill was evidenced', () => {
    const sources = (skill: string) => new Set((parsed.skillEvidence ?? []).filter((e) => e.skill === skill).map((e) => e.sourceLabel));
    assert.ok(sources('React').has('Technical Skills'));
    assert.ok(sources('React').has('Project: TaskFlow'));
    assert.ok([...sources('React')].some((s) => s.startsWith('Work Experience')));
    assert.ok(sources('Node.js').has('Project: CampusConnect'));
  });
});

describe('PDF extraction edge cases', () => {
  it('rejects an empty (blank) PDF with the scanned / unreadable message', async () => {
    await assert.rejects(parsePdf(await blankPdf()), (error: Error) => error instanceof ResumeExtractionError && error.message === SCANNED_PDF_MESSAGE);
  });

  it('rejects an image-only (scanned) PDF with a clear message', async () => {
    await assert.rejects(parsePdf(await scannedPdf()), (error: Error) => error instanceof ResumeExtractionError && /scanned or image-only/.test(error.message));
  });

  it('rejects a damaged PDF and a non-PDF file', async () => {
    const damaged = new TextEncoder().encode('%PDF-1.4\nthis is not really a pdf');
    await assert.rejects(extractPdfText(damaged), ResumeExtractionError);
    assert.equal(looksLikePdf(new TextEncoder().encode('PK\u0003\u0004 not a pdf')), false);
  });

  it('handles multi-line entries, institution-first layouts and other date / grade formats', async () => {
    const { parsed } = await parsePdf(
      await textPdf([
        'Priya Nair',
        'Kochi, Kerala | priya.nair.example@example.com | +91 91234 56789',
        '',
        'ACADEMIC QUALIFICATIONS',
        'Coastal College of Engineering, Kochi',
        'B.Tech in Electronics and Communication',
        'Engineering, Aug 2021 - May 2025, 7.9 CGPA',
        'Higher Secondary (Class XII), State Board',
        'St. Mary Higher Secondary School, Kochi',
        '2021 | 91.4%',
        '',
        'SKILLS',
        'Languages: Java, C++',
        'Tools: Git, Linux',
        '',
        'PROJECTS',
        'Smart Irrigation Monitor | Python, Raspberry Pi',
        'Built a sensor dashboard that reports soil moisture readings every',
        'minute to a web page.',
      ])
    );
    assert.equal(parsed.education.length, 2);
    const [btech, xii] = parsed.education;
    assert.equal(btech.degree, 'B.Tech in Electronics and Communication Engineering');
    assert.equal(btech.institution, 'Coastal College of Engineering');
    assert.equal(btech.startYear, '2021');
    assert.equal(btech.graduationYear, '2025');
    assert.equal(btech.expected, false);
    assert.equal(btech.cgpa, '7.9');
    assert.equal(xii.institution, 'St. Mary Higher Secondary School');
    assert.equal(xii.level, 'class_xii');
    assert.equal(xii.graduationYear, '2021');
    assert.equal(xii.percentage, '91.4%');
    assert.ok(parsed.education.every((e) => e.cgpa !== '2021' && e.percentage !== '2021%'), 'years are never grades');
    const skills = parsed.skills.map((s) => s.skill);
    assert.ok(skills.includes('Java') && skills.includes('C++') && !skills.includes('JavaScript') && !skills.includes('C'));
    const project = parsed.projectEntries?.[0];
    assert.equal(project?.title, 'Smart Irrigation Monitor');
    assert.ok(project?.technologies.includes('Python'));
    assert.match(project?.description ?? '', /every minute to a web page/, 'wrapped lines are joined');
  });

  it('reports missing fields as empty instead of guessing', async () => {
    const { parsed } = await parsePdf(
      await textPdf([
        'Rohan Mehta',
        '',
        'SKILLS',
        'Python, Excel, Communication',
        '',
        'PROJECTS',
        'Expense Tracker - Python, Excel',
        'Tracks monthly spending from bank statement exports.',
      ])
    );
    assert.equal(parsed.candidateName, 'Rohan Mehta');
    assert.equal(parsed.email, '');
    assert.equal(parsed.phone, '');
    assert.equal(parsed.location, '');
    assert.equal(parsed.linkedinUrl, '');
    assert.deepEqual(parsed.education, []);
    assert.deepEqual(parsed.experienceEntries, []);
    assert.deepEqual(parsed.certifications, []);
  });
});

describe('parser text rules', () => {
  it('does not confuse dates with CGPA or percentages', () => {
    const parsed = parseResumeText(
      ['Education', 'BCA, Lakeside University, 2022 - 2025, Percentage: 78%', 'Class X, Hill View School, 2019, CGPA 9.2/10'].join('\n'),
      { now: NOW }
    );
    assert.equal(parsed.education[0].percentage, '78%');
    assert.equal(parsed.education[0].cgpa, '');
    assert.equal(parsed.education[0].graduationYear, '2025');
    assert.equal(parsed.education[1].cgpa, '9.2/10');
    assert.equal(parsed.education[1].graduationYear, '2019');
    assert.equal(parsed.education[1].level, 'class_x');
  });

  it('never turns a school or college line into a qualification', () => {
    const parsed = parseResumeText(
      ['EDUCATION', 'Class XII', 'Sunrise Higher Secondary School, Patna', 'Diploma in Mechanical Engineering', 'Government Polytechnic College, Pune'].join('\n'),
      { now: NOW }
    );
    assert.deepEqual(
      parsed.education.map((e) => [e.degree, e.institution]),
      [
        ['Class XII', 'Sunrise Higher Secondary School'],
        ['Diploma in Mechanical Engineering', 'Government Polytechnic College'],
      ]
    );
  });

  it('avoids substring false positives', () => {
    const parsed = parseResumeText(['Skills', 'Proactive, reactive problem solving, Javanese culture club, Objective-C, C#'].join('\n'), { now: NOW });
    const skills = parsed.skills.map((s) => s.skill);
    assert.ok(!skills.includes('React'));
    assert.ok(!skills.includes('Java'));
    assert.ok(!skills.includes('C'));
    assert.ok(skills.includes('C#'));
  });
});
