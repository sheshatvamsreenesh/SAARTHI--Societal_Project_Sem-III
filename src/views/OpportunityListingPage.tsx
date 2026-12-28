'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { OpportunityCard } from '../components/OpportunityCard';
import { Button } from '../components/ui/Buttons';
import { CardSkeleton, EmptyState } from '../components/ui/States';
import { OPPORTUNITY_CATEGORIES, SAMPLE_OPPORTUNITIES } from '../data/demoData';
import {
  EXPERIENCE_LEVELS,
  locationKeys,
  matchesExperience,
  matchesSearch,
  skillKeys,
  type ExperienceLevel,
} from '../lib/opportunities/filters';
import type { Opportunity } from '../types/saarthi';

interface OpportunityListingPageProps {
  initialQuery?: string;
  initialCategory?: string;
  onSelectOpportunity: (id: string, opportunity: Opportunity) => void;
  insideDashboard?: boolean;
}

interface LiveFeedState {
  status: 'loading' | 'live' | 'not_configured' | 'unavailable' | 'quota_protected';
  opportunities: Opportunity[];
  fetchedAt: string | null;
  message: string;
  keywords: string;
}

const SAMPLE_WITH_SOURCE: Opportunity[] = SAMPLE_OPPORTUNITIES.map((o) => ({ ...o, source: 'sample' }));

function formatRefreshed(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export const OpportunityListingPage: React.FC<OpportunityListingPageProps> = ({
  initialQuery = '',
  initialCategory = '',
  onSelectOpportunity,
  insideDashboard = false,
}) => {
  const [search, setSearch] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory || 'All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [workModeFilter, setWorkModeFilter] = useState('All');
  const [skillFilter, setSkillFilter] = useState('All');
  const [experienceFilter, setExperienceFilter] = useState<ExperienceLevel>('entry');
  const [isLoading, setIsLoading] = useState(false);
  const [liveFeed, setLiveFeed] = useState<LiveFeedState>({
    status: 'loading',
    opportunities: [],
    fetchedAt: null,
    message: '',
    keywords: '',
  });

  // Live listings come from the server-side Jooble route (cached; the key stays on the server).
  // Searches run only on Enter to respect the daily API quota.
  const loadLiveListings = useCallback(async (keywords: string) => {
    setLiveFeed((prev) => ({ ...prev, status: 'loading' }));
    try {
      const params = new URLSearchParams();
      if (keywords.trim()) params.set('q', keywords.trim());
      const response = await fetch(`/api/opportunities/?${params.toString()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('Request failed');
      const data = (await response.json()) as Omit<LiveFeedState, 'status'> & { status: LiveFeedState['status'] };
      setLiveFeed({
        status: data.status,
        opportunities: Array.isArray(data.opportunities) ? data.opportunities : [],
        fetchedAt: data.fetchedAt ?? null,
        message: data.message || '',
        keywords: data.keywords || '',
      });
    } catch {
      setLiveFeed({
        status: 'unavailable',
        opportunities: [],
        fetchedAt: null,
        message: 'Live listings are temporarily unavailable. Showing sample listings.',
        keywords: '',
      });
    }
  }, []);

  useEffect(() => {
    void loadLiveListings(initialQuery);
  }, [initialQuery, loadLiveListings]);

  // Opportunities posted on SAARTHI by approved companies (HR portal). Shown first and labelled separately.
  const [companyListings, setCompanyListings] = useState<Opportunity[]>([]);
  const [companyStatus, setCompanyStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [companyReload, setCompanyReload] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setCompanyStatus('loading');
    fetch('/api/opportunities/company/', { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error('Request failed');
        return r.json();
      })
      .then((data: { opportunities?: Opportunity[] }) => {
        if (cancelled) return;
        if (Array.isArray(data.opportunities)) setCompanyListings(data.opportunities);
        setCompanyStatus('loaded');
      })
      .catch(() => {
        if (!cancelled) setCompanyStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [companyReload]);

  const listingsLoading = liveFeed.status === 'loading' || companyStatus === 'loading';
  const liveFailed = liveFeed.status === 'unavailable' || liveFeed.status === 'quota_protected';
  const loadFailed = !listingsLoading && (liveFailed || companyStatus === 'error');
  const retry = () => {
    if (liveFailed) void loadLiveListings(search);
    if (companyStatus === 'error') setCompanyReload((n) => n + 1);
  };

  const allOpportunities = useMemo(
    () => [...companyListings, ...liveFeed.opportunities, ...SAMPLE_WITH_SOURCE],
    [companyListings, liveFeed.opportunities]
  );
  const liveCount = liveFeed.opportunities.length;
  const companyCount = companyListings.length;

  useEffect(() => {
    setSearch(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategoryFilter(initialCategory || 'All');
  }, [initialCategory]);

  const uniqueLocations = useMemo(
    () => ['All', ...Array.from(new Set(allOpportunities.flatMap((o) => locationKeys(o.location)))).sort()],
    [allOpportunities]
  );

  const uniqueSkills = useMemo(() => {
    return ['All', ...Array.from(new Set(allOpportunities.flatMap(skillKeys))).sort()];
  }, [allOpportunities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allOpportunities.filter((opp) => {
      if (categoryFilter !== 'All' && opp.category !== categoryFilter) return false;
      if (locationFilter !== 'All' && !locationKeys(opp.location).includes(locationFilter)) return false;
      if (typeFilter !== 'All' && opp.type !== typeFilter) return false;
      if (workModeFilter !== 'All' && opp.workMode !== workModeFilter) return false;
      if (!matchesExperience(opp, experienceFilter)) return false;
      if (skillFilter !== 'All' && !skillKeys(opp).includes(skillFilter)) return false;
      // Live results already matched the server-side keyword search.
      if (q && !(opp.source === 'jooble' && liveFeed.keywords.toLowerCase() === q) && !matchesSearch(opp, q)) return false;
      return true;
    });
  }, [allOpportunities, liveFeed.keywords, search, categoryFilter, locationFilter, typeFilter, workModeFilter, skillFilter, experienceFilter]);

  // The empty state offers every listing; Reset returns to the default (entry-level) view.
  const clearFilters = () => {
    resetFilters();
    setExperienceFilter('any');
  };

  const resetFilters = () => {
    setIsLoading(true);
    setSearch('');
    setCategoryFilter('All');
    setLocationFilter('All');
    setTypeFilter('All');
    setWorkModeFilter('All');
    setSkillFilter('All');
    setExperienceFilter('entry');
    window.setTimeout(() => setIsLoading(false), 220);
  };

  return (
    <div className={insideDashboard ? 'space-y-6' : 'max-w-[1160px] mx-auto px-5 sm:px-8 py-10 space-y-7'}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101820] tracking-tight">
            Explore Career Opportunities
          </h1>
          <p className="text-sm text-[#65717D]">
            {liveCount > 0
              ? 'Filter live listings from Jooble India and sample roles by skill, location, and work mode.'
              : 'Filter sample internships, trainee programs, and early-career roles by skill, location, and work mode.'}
          </p>
        </div>
        <div className="text-xs font-medium text-[#65717D] font-[family-name:var(--font-mono)] tabular-nums md:text-right space-y-1">
          <div>
            {liveCount > 0 || companyCount > 0
              ? `Showing ${filtered.length} of ${allOpportunities.length} listings (${[
                  companyCount > 0 ? `${companyCount} posted on SAARTHI` : '',
                  liveCount > 0 ? `${liveCount} from Jooble India` : '',
                ]
                  .filter(Boolean)
                  .join(', ')})`
              : `Showing ${filtered.length} of ${SAMPLE_OPPORTUNITIES.length} sample listings`}
          </div>
          {liveFeed.status === 'loading' ? (
            <div aria-live="polite">Checking for live listings…</div>
          ) : liveCount > 0 && liveFeed.fetchedAt ? (
            <div aria-live="polite">Jooble listings last refreshed {formatRefreshed(liveFeed.fetchedAt)}</div>
          ) : null}
        </div>
      </div>

      {/* Filter Bar */}
      <section
        className="bg-white border border-[#E6EDF4] rounded-xl p-5 space-y-4"
        aria-label="Filter opportunities"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Keyword Search */}
          <div className="md:col-span-5 relative flex items-center">
            <Search
              className="w-4 h-4 text-[#65717D] absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void loadLiveListings(search);
              }}
              placeholder="Search role title, company, or skill..."
              aria-label="Search opportunities"
              className="w-full bg-[#F8FBFF] border border-[#E6EDF4] focus:border-[#0788F9] focus:bg-white rounded-lg pl-10 pr-3.5 py-2.5 text-sm text-[#101820] placeholder:text-[#65717D]/80 focus:outline-none transition-colors"
            />
          </div>

          {/* Category */}
          <div className="md:col-span-4">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full bg-[#F8FBFF] border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2.5 text-sm text-[#101820] focus:outline-none"
            >
              <option value="All">All Categories</option>
              {OPPORTUNITY_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Location */}
          <div className="md:col-span-3">
            <select
              aria-label="Filter by location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full bg-[#F8FBFF] border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2.5 text-sm text-[#101820] focus:outline-none"
            >
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === 'All' ? 'All Locations' : loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 items-center pt-1">
          <div className="md:col-span-4">
            <select
              aria-label="Filter by opportunity type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#101820] focus:outline-none"
            >
              <option value="All">All Opportunity Types</option>
              <option value="Internship">Internship</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Graduate Trainee">Graduate Trainee</option>
              <option value="Apprenticeship">Apprenticeship</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <select
              aria-label="Filter by work mode"
              value={workModeFilter}
              onChange={(e) => setWorkModeFilter(e.target.value)}
              className="w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#101820] focus:outline-none"
            >
              <option value="All">All Work Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-Site">On-Site</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <select
              aria-label="Filter by experience level"
              value={experienceFilter}
              onChange={(e) => setExperienceFilter(e.target.value as ExperienceLevel)}
              className="w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#101820] focus:outline-none"
            >
              {EXPERIENCE_LEVELS.map((level) => (
                <option key={level.id} value={level.id}>
                  {level.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-10">
            <select
              aria-label="Filter by skill"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
              className="w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2 text-xs sm:text-sm text-[#101820] focus:outline-none"
            >
              {uniqueSkills.map((sk) => (
                <option key={sk} value={sk}>
                  {sk === 'All' ? 'Filter by Skill (Any)' : sk}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              fullWidth
              onClick={resetFilters}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          </div>
        </div>
      </section>

      {/* A failed load is reported as such, never as "no results". */}
      {loadFailed && (
        <div role="alert" className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#92400E]">
          <span>
            {[liveFailed ? liveFeed.message : '', companyStatus === 'error' ? 'Roles posted on SAARTHI could not be loaded.' : ''].filter(Boolean).join(' ')}
          </span>
          {(liveFeed.status !== 'quota_protected' || companyStatus === 'error') && (
            <Button size="sm" variant="outline" onClick={retry}>Try Again</Button>
          )}
        </div>
      )}

      {/* Results Area */}
      {(isLoading || listingsLoading) && (
        <div role="status" aria-label="Loading live listings">
          <CardSkeleton count={4} />
        </div>
      )}
      {isLoading || (listingsLoading && filtered.length === 0) ? null : filtered.length === 0 ? (
        !loadFailed && (
        <EmptyState
          icon={<Filter className="w-6 h-6" />}
          title="No matching opportunities found"
          description="Try broadening your search keywords or clearing one or more active experience, location, work mode, or skill filters."
          actionLabel="Clear All Filters"
          onAction={clearFilters}
        />
        )
      ) : (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            insideDashboard ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          } gap-5`}
        >
          {filtered.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opportunity={opp}
              onSelect={(id) => onSelectOpportunity(id, opp)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
