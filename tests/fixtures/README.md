# Test fixtures

`sample-resume.pdf` is a **fictional** resume used only as a regression fixture
for the resume parser and eligibility engine. The person, institutions and
company in it do not exist, and the email and phone number are placeholders.
The application never reads this file at runtime.

`sample-resume.html` is its source. To regenerate the PDF (Chromium print to
A4, 14 mm margins), render the HTML with Playwright:

```js
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('file://' + require('path').resolve('tests/fixtures/sample-resume.html'));
await page.pdf({ path: 'tests/fixtures/sample-resume.pdf', format: 'A4', margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } });
await browser.close();
```

Other test PDFs (multi-line layouts, missing fields, empty and image-only
files) are generated inside the tests with `pdf-lib`.
