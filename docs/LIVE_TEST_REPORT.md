# SAARTHI: live testing report (14 Dec 2026)

> Update 15 Dec 2026: the demo workspace (check 43) has been removed on branch
> `claude/profile-name-avatar`; email and password login is now the only way in.

Tested on the Vercel **Preview** of branch `claude/focused-gauss-m7hnuw`, with
the real Supabase project and the real Jooble India API, in a real Chromium
browser. Production and `main` were not changed.

Preview: `https://saarthi-societal-project-sem-iii-git-5df956-ssreenesh1529-3989.vercel.app`

**Result: 43 of 43 checks passed.** The only browser console error was the
Vercel toolbar (`vercel.live`) being blocked by the test machine's network.
That error is not part of SAARTHI.

## 1. What the 43 checks covered

Two new student accounts (A and B) were registered for the run.

| # | Check | What it proves |
| --- | --- | --- |
| **Access** | | |
| 1 | Anonymous `/dashboard` redirects to login | Dashboard pages need a login (server-side redirect) |
| **Registration and profile (account A)** | | |
| 2 | Register leads to the dashboard | Live Supabase sign-up and session cookie work |
| 3 | Welcome shows the name from the database | A `profiles` row is created on sign-up and read back |
| 4 | Plan shown as Free | New accounts start on Free |
| 5 | No load error | All workspace data loads for a new account |
| **Live listings (Jooble)** | | |
| 6 | Live Jooble count shown | The server fetched real listings |
| 7 | No "real-time" wording | No overclaiming; the refresh time is shown instead |
| 8 | Details page resolves a Jooble listing | Listing details are rebuilt on the server, not trusted from the browser |
| 9 | Original listing link present | Students can verify on the source site |
| 10 | Jooble source line | The source is credited on the listing |
| 11 | Save action OK (server) | The save is written to `saved_opportunities` |
| 12 | Saved state persists after reload | The save is read back from the database |
| **Resume and eligibility** | | |
| 13 | Server extracted resume | The PDF is uploaded to private storage and its text is extracted |
| 14 | Evidence quoted | Each Met item quotes a resume line |
| 15 | Frontend role: Meets Baseline Eligibility | The rule-based eligibility result is correct for a strong resume |
| 16 | Resume persists after reload | The resume row is saved and read back |
| 17 | Data Analyst result differs | Eligibility depends on the role and lists Missing items |
| 18 | Clarification saved | A student note on an Unclear item is stored and labelled "self-declared" |
| 19 | Private file opens via signed URL | A 60-second signed link returns the PDF |
| 20 | Same file refused without a signature | The bucket is private |
| **Assessment** | | |
| 21 | Start payload has no answer key | Answers and explanations never reach the browser |
| 22 | Timer near 12:00 | The server sets the deadline |
| 23 | Server score shown | The score is computed in the database, not the browser |
| 24 | Explanations shown for incorrect answers | Feedback after submission |
| **Dashboard and other pages** | | |
| 25 | Activity shows the assessment | The dashboard reads the saved attempt |
| 26 | Saved opportunities on the dashboard | Saved listings appear |
| 27 | Application tracked with stage | The application stage updates through the workflow |
| 28 | Skill report from saved attempts | The report uses real attempts, not sample data |
| 29 | Free: PDF report refused (403) | The Premium feature is enforced on the server |
| 30 | Profile edits persist | Profile saved to the database and read back |
| 31 | NPTEL/SWAYAM resources listed | Learning resources page |
| **Free limit and Premium (simulated)** | | |
| 32 | 4th Free attempt refused | The 3 attempts per assessment per 24 h limit is enforced by the database |
| 33 | Premium PDF report downloaded | A valid PDF is generated after switching to Premium |
| 34 | Premium allows a 4th attempt | Premium removes the limit |
| 35 | Attempt history shows 4 | All attempts are stored |
| 36 | Past attempt review opens | Review of an earlier attempt |
| **Privacy (account B)** | | |
| 37 | B sees none of A's applications | Row Level Security |
| 38 | B sees none of A's resume and no sample data | Row Level Security; a new account starts empty |
| 39 | B's attempt history is empty | Row Level Security |
| 40 | B (Free) report refused (403) | Plan check is per account |
| 41 | Non-PDF upload rejected (415) | Server-side file validation |
| **Logout and demo** | | |
| 42 | After logout the dashboard needs a login | The session is cleared |
| 43 | Demo workspace works on the Preview | The no-login fallback still works |

These were checked only on a local test copy, not live:
- what happens when Jooble is down, and the 10-minute retry back-off;
- the SQL-level Row Level Security tests (25 cases);
- the timer auto-submitting at 00:00;
- the screenshot comparison against the original design.

## 2. Known bugs and limitations

No open bugs were found. Limitations to be aware of:

- **Saving is shown instantly.** "Saved" appears at once and the database write
  takes about 1 second. Leaving the page in that second can lose the save.
- **Premium is simulated.** There is no payment. Any signed-in student can
  switch with "Try Premium (simulated)" or "Switch to Free". To make plans
  admin-only, see `SETUP_AND_DEMO.md` section 2.
- **Free attempt limit.** The limit is 3 attempts per assessment per 24 hours,
  so rehearsing on the Free account uses up its attempts.
- **Resumes:**
  - Only text-based PDFs up to 4 MB are accepted. Scanned PDFs give "Unclear" results.
  - Analysis is rule-based: it reports what the resume shows and does not judge quality.
- **Jooble:**
  - Searches run only when Enter is pressed.
  - Results are cached for 6 hours.
  - Each server instance makes at most 80 requests a day (Jooble allows 100).
  - Many listings do not state a deadline; they show "Deadline not stated".
  - If Jooble fails, labelled sample listings are shown instead.
- **Password reset on the Preview** needs the Preview URL in the Supabase
  redirect list. Login and registration do not.
- **Production is not configured or deployed.** Its env vars could not be
  verified from here.

## 3. Demo accounts

| Account | Plan | Status |
| --- | --- | --- |
| Free demo account (created by the project owner) | Free | Verified by the owner in `public.profiles`; not logged into during testing |
| Premium demo account (created by the project owner) | Premium | Verified by the owner in `public.profiles`; not logged into during testing |
| `saarthi.livetest.a.<number>@example.com` (2 accounts) | Premium (switched during testing) | Test only; delete |
| `saarthi.livetest.b.<number>@example.com` (2 accounts) | Free | Test only; delete |

Log in once with each demo account before presenting to confirm the password
and plan.

## 4. Demonstration steps

Before the presentation:
1. Open the Preview URL and log in with both demo accounts once.
2. Open **Find Opportunities** once so the Jooble listings are cached.
3. Have a text-based PDF resume ready.
4. If you want to show the Free limit live, take the Frontend assessment 3
   times on the Free account beforehand.

During the presentation:
1. **Access control.** Open `/dashboard/` while logged out; it redirects to Login.
   Log in with the **Free** account and point out "Plan: Free" and the welcome name.
2. **Live listings.** Open **Find Opportunities**. Show "Jooble listings last
   refreshed …". Type `react` in the search box and press **Enter**.
3. **Listing details and Safe Apply.** Open a listing marked "via Jooble".
   - Show the source line and **View Original Listing**.
   - Show the **Safe Apply Check**: confirmed facts versus warnings, the
     "cannot guarantee" note, cybercrime.gov.in and helpline 1930.
   - Click **Save Opportunity** and wait a second.
4. **Resume eligibility.** Open the frontend intern sample listing and click
   **Apply / Continue**. Upload the PDF.
   - Show the extracted details.
   - Show the Met, Missing and Unclear items with quoted resume evidence.
   - Switch the role selector to *Associate Data Analyst* to show a different result.
   - Add a clarification to an Unclear item; it is labelled self-declared.
   - On the **Resume Upload** tab, click the file name to open the private PDF.
5. **Assessment.**
   - Click **Proceed to Assessment**, then **Start Assessment**.
   - Point out the randomised questions and the server timer.
   - Answer, click **Review & Submit**, then **Submit Assessment**.
   - Show "Scored on Server", the skill breakdown and the explanations.
6. **Progress.** Open the following pages:
   - **Dashboard**: progress tracker, activity and saved opportunity.
   - **My Applications**: the stage.
   - **Skill Report**: demonstrated skills and improvement areas.
   - **Learning Resources**: NPTEL and SWAYAM listed first.
   - **Profile**: edit a field, save, then reload.
7. **Free versus Premium.**
   - On the Free account, show that the PDF report is locked. If you prepared
     step 4 above, also show the refused 4th attempt.
   - Log out, log in with the **Premium** account, open **Skill Report** and
     click **Download PDF Report**.
   - Alternatively, click "Try Premium (simulated)" on the Free account. Click
     "Switch to Free" afterwards so it stays a Free account.
8. **Logout.** Log out and click **Open Student Workspace** to show that the
   workspace needs a login.

## 5. Remaining manual setup

1. Restore Vercel **Deployment Protection** after testing. Viewers then need a
   Vercel login, so keep it off while you demo from the Preview link.
2. Delete the test accounts:
   - First delete their folders under `resumes/` in Supabase Storage.
   - Then run this in the SQL Editor:
     ```sql
     delete from auth.users where email like 'saarthi.livetest.%@example.com';
     ```
3. Optional: add the Preview URL followed by `/**` to the Supabase Redirect URLs to test password reset on the Preview.
4. Before any Production deploy (not approved yet):
   - Add `NEXT_PUBLIC_SUPABASE_URL` and `JOOBLE_API_KEY` to the Vercel
     Production env.
   - Merge the branch into `main` only with your approval.
