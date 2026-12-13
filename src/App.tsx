import React, { useEffect, useMemo, useState } from 'react';
import { DashboardLayout } from './components/DashboardLayout';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import {
  SAMPLE_APPLICATIONS,
  SAMPLE_ASSESSMENTS,
  SAMPLE_LEARNING_RESOURCES,
  SAMPLE_OPPORTUNITIES,
  SAMPLE_SKILL_REPORT,
  SAMPLE_STUDENT_PROFILE,
} from './data/demoData';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { AssessmentPage } from './pages/AssessmentPage';
import { AuthPages } from './pages/AuthPages';
import { DashboardOverview } from './pages/DashboardOverview';
import { LandingPage } from './pages/LandingPage';
import { LearningResourcesPage } from './pages/LearningResourcesPage';
import { OpportunityDetailsPage } from './pages/OpportunityDetailsPage';
import { OpportunityListingPage } from './pages/OpportunityListingPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResumeWorkflowPage } from './pages/ResumeWorkflowPage';
import { SkillReportPage } from './pages/SkillReportPage';
import {
  AssessmentModule,
  LearningResource,
  ResumeFileDetails,
  SkillVerificationEntry,
  StudentApplication,
  StudentProfile,
} from './types/saarthi';

function parseLocation() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

export default function App() {
  const [route, setRoute] = useState(parseLocation);

  // Demonstration Workspace State (cleanly separated from UI components, ready for backend API integration)
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(SAMPLE_STUDENT_PROFILE);
  const [resumeFile, setResumeFile] = useState<ResumeFileDetails | null>({
    fileName: 'Aarav_Kulkarni_Resume_Sample.pdf',
    fileSizeLabel: '248 KB',
    fileType: 'PDF Document',
    uploadedAt: 'Sample resume preloaded',
    isSample: true,
  });
  const [applications] = useState<StudentApplication[]>(SAMPLE_APPLICATIONS);
  const [assessments, setAssessments] = useState<AssessmentModule[]>(SAMPLE_ASSESSMENTS);
  const [skillReport, setSkillReport] = useState<SkillVerificationEntry[]>(SAMPLE_SKILL_REPORT);
  const [resources, setResources] = useState<LearningResource[]>(SAMPLE_LEARNING_RESOURCES);

  useEffect(() => {
    const onPopState = () => setRoute(parseLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: string) => {
    const url = new URL(to, window.location.origin);
    if (url.pathname === route.pathname && url.search === route.search) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setRoute({ pathname: url.pathname, search: url.search });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const searchParams = useMemo(() => new URLSearchParams(route.search), [route.search]);

  const profileCompletion = useMemo(() => {
    const checks = [
      Boolean(studentProfile.fullName.trim()),
      Boolean(studentProfile.email.trim()),
      Boolean(studentProfile.phone.trim()),
      Boolean(studentProfile.city.trim()),
      Boolean(studentProfile.degree.trim()),
      Boolean(studentProfile.institution.trim()),
      studentProfile.skills.length >= 3,
      Boolean(resumeFile),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [studentProfile, resumeFile]);

  const handleCompleteAssessment = (
    moduleId: string,
    answers: Record<string, number>
  ) => {
    const targetMod = assessments.find((m) => m.id === moduleId);
    setAssessments((prev) =>
      prev.map((m) =>
        m.id === moduleId
          ? { ...m, status: 'Completed', scheduledLabel: 'Completed in Demo Workspace' }
          : m
      )
    );

    if (!targetMod) return;

    setSkillReport((prev) => {
      const updated = [...prev];
      targetMod.questions.forEach((q) => {
        const chosen = answers[q.id];
        const isCorrect = chosen === q.correctIndex;
        const existingIdx = updated.findIndex(
          (entry) => entry.skill.toLowerCase() === q.skillTag.toLowerCase()
        );
        const nextLevel =
          chosen === undefined
            ? 'Not Assessed'
            : isCorrect
            ? 'Demonstrated'
            : 'Needs Improvement';

        const nextEntry: SkillVerificationEntry = {
          skill: q.skillTag,
          claimedInResume:
            existingIdx >= 0 ? updated[existingIdx].claimedInResume : false,
          demonstrationLevel: nextLevel,
          observedAccuracyLabel:
            chosen === undefined
              ? 'Skipped during assessment'
              : isCorrect
              ? 'Verified in completed demo module'
              : 'Review recommended after module check',
          assessmentModule: targetMod.title,
          notes:
            chosen === undefined
              ? 'Complete this question to evaluate readiness.'
              : isCorrect
              ? 'Accurate response recorded in demonstration assessment.'
              : 'Revisit core concepts and targeted learning resources.',
        };

        if (existingIdx >= 0) {
          updated[existingIdx] = nextEntry;
        } else {
          updated.push(nextEntry);
        }
      });
      return updated;
    });
  };

  const handleUpdateResourceStatus = (id: string, status: LearningResource['status']) => {
    setResources((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  };

  const { pathname } = route;

  // 1. Auth Routes
  if (pathname === '/login') {
    return <AuthPages mode="login" onNavigate={navigate} />;
  }
  if (pathname === '/register') {
    return <AuthPages mode="register" onNavigate={navigate} />;
  }
  if (pathname === '/forgot-password') {
    return <AuthPages mode="forgot-password" onNavigate={navigate} />;
  }

  // 2. Public Opportunity Listing & Details Routes
  if (pathname === '/opportunities') {
    return (
      <div className="min-h-screen bg-[#F5F8FB] flex flex-col">
        <Navbar currentPath={pathname} onNavigate={navigate} />
        <main className="flex-1">
          <OpportunityListingPage
            initialQuery={searchParams.get('q') || ''}
            initialCategory={searchParams.get('category') || ''}
            onSelectOpportunity={(id) => navigate(`/opportunities/${id}`)}
          />
        </main>
        <Footer onNavigate={navigate} />
      </div>
    );
  }

  if (pathname.startsWith('/opportunities/')) {
    const oppId = pathname.replace('/opportunities/', '');
    const selectedOpp = SAMPLE_OPPORTUNITIES.find((o) => o.id === oppId);
    return (
      <div className="min-h-screen bg-[#F5F8FB] flex flex-col">
        <Navbar currentPath={pathname} onNavigate={navigate} />
        <main className="flex-1">
          <OpportunityDetailsPage
            opportunity={selectedOpp}
            onBack={() => navigate('/opportunities')}
            onContinueToResume={(id) => navigate(`/dashboard/resume?opp=${id}`)}
            onStartAssessment={(modId) => navigate(`/dashboard/assessments?module=${modId}`)}
          />
        </main>
        <Footer onNavigate={navigate} />
      </div>
    );
  }

  // 3. Student Dashboard Routes
  if (pathname.startsWith('/dashboard')) {
    let pageTitle = 'Overview';
    let content: React.ReactNode = null;

    if (pathname === '/dashboard' || pathname === '/dashboard/') {
      pageTitle = 'Student Dashboard Overview';
      content = (
        <DashboardOverview
          studentProfile={studentProfile}
          profileCompletion={profileCompletion}
          opportunities={SAMPLE_OPPORTUNITIES}
          applications={applications}
          assessments={assessments}
          skillReport={skillReport}
          resumeFile={resumeFile}
          onNavigate={navigate}
        />
      );
    } else if (pathname === '/dashboard/opportunities') {
      pageTitle = 'Find Opportunities';
      content = (
        <OpportunityListingPage
          initialQuery={searchParams.get('q') || ''}
          initialCategory={searchParams.get('category') || ''}
          onSelectOpportunity={(id) => navigate(`/dashboard/opportunities/${id}`)}
          insideDashboard
        />
      );
    } else if (pathname.startsWith('/dashboard/opportunities/')) {
      const oppId = pathname.replace('/dashboard/opportunities/', '');
      const selectedOpp = SAMPLE_OPPORTUNITIES.find((o) => o.id === oppId);
      pageTitle = selectedOpp ? selectedOpp.title : 'Opportunity Details';
      content = (
        <OpportunityDetailsPage
          opportunity={selectedOpp}
          onBack={() => navigate('/dashboard/opportunities')}
          onContinueToResume={(id) => navigate(`/dashboard/resume?opp=${id}`)}
          onStartAssessment={(modId) => navigate(`/dashboard/assessments?module=${modId}`)}
          insideDashboard
        />
      );
    } else if (pathname === '/dashboard/applications') {
      pageTitle = 'My Applications';
      content = <ApplicationsPage applications={applications} onNavigate={navigate} />;
    } else if (pathname === '/dashboard/resume') {
      pageTitle = 'Resume Upload & Eligibility Analysis';
      content = (
        <ResumeWorkflowPage
          initialOpportunityId={searchParams.get('opp') || undefined}
          resumeFile={resumeFile}
          onUpdateResumeFile={setResumeFile}
          onNavigate={navigate}
        />
      );
    } else if (pathname === '/dashboard/assessments') {
      pageTitle = 'Skill Assessments';
      content = (
        <AssessmentPage
          assessments={assessments}
          initialModuleId={searchParams.get('module') || undefined}
          onCompleteAssessment={handleCompleteAssessment}
          onNavigate={navigate}
        />
      );
    } else if (pathname === '/dashboard/skill-report') {
      pageTitle = 'My Skill Verification Report';
      content = <SkillReportPage skillReport={skillReport} onNavigate={navigate} />;
    } else if (pathname === '/dashboard/resources') {
      pageTitle = 'Learning Resources';
      content = (
        <LearningResourcesPage
          resources={resources}
          onUpdateStatus={handleUpdateResourceStatus}
        />
      );
    } else if (pathname === '/dashboard/profile') {
      pageTitle = 'Student Profile';
      content = (
        <ProfilePage
          profile={studentProfile}
          profileCompletion={profileCompletion}
          resumeFile={resumeFile}
          onSaveProfile={setStudentProfile}
          onNavigate={navigate}
        />
      );
    } else {
      pageTitle = 'Student Dashboard Overview';
      content = (
        <DashboardOverview
          studentProfile={studentProfile}
          profileCompletion={profileCompletion}
          opportunities={SAMPLE_OPPORTUNITIES}
          applications={applications}
          assessments={assessments}
          skillReport={skillReport}
          resumeFile={resumeFile}
          onNavigate={navigate}
        />
      );
    }

    return (
      <DashboardLayout
        currentPath={pathname}
        onNavigate={navigate}
        studentProfile={studentProfile}
        pageTitle={pageTitle}
      >
        {content}
      </DashboardLayout>
    );
  }

  // 4. Default: Landing Page
  return <LandingPage currentPath={pathname} onNavigate={navigate} />;
}
