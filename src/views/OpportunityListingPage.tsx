'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { OpportunityCard } from '../components/OpportunityCard';
import { Button } from '../components/ui/Buttons';
import { CardSkeleton, EmptyState } from '../components/ui/States';
import { OPPORTUNITY_CATEGORIES, SAMPLE_OPPORTUNITIES } from '../data/demoData';

interface OpportunityListingPageProps {
  initialQuery?: string;
  initialCategory?: string;
  onSelectOpportunity: (id: string) => void;
  insideDashboard?: boolean;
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
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setSearch(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategoryFilter(initialCategory || 'All');
  }, [initialCategory]);

  const uniqueLocations = useMemo(
    () => ['All', ...Array.from(new Set(SAMPLE_OPPORTUNITIES.map((o) => o.location)))],
    []
  );

  const uniqueSkills = useMemo(() => {
    const all = SAMPLE_OPPORTUNITIES.flatMap((o) => [...o.mandatorySkills, ...o.preferredSkills]);
    return ['All', ...Array.from(new Set(all)).sort()];
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SAMPLE_OPPORTUNITIES.filter((opp) => {
      if (categoryFilter !== 'All' && opp.category !== categoryFilter) return false;
      if (locationFilter !== 'All' && opp.location !== locationFilter) return false;
      if (typeFilter !== 'All' && opp.type !== typeFilter) return false;
      if (workModeFilter !== 'All' && opp.workMode !== workModeFilter) return false;
      if (
        skillFilter !== 'All' &&
        !opp.mandatorySkills.includes(skillFilter) &&
        !opp.preferredSkills.includes(skillFilter)
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          opp.title,
          opp.company,
          opp.category,
          opp.location,
          ...opp.mandatorySkills,
          ...opp.preferredSkills,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [search, categoryFilter, locationFilter, typeFilter, workModeFilter, skillFilter]);

  const resetFilters = () => {
    setIsLoading(true);
    setSearch('');
    setCategoryFilter('All');
    setLocationFilter('All');
    setTypeFilter('All');
    setWorkModeFilter('All');
    setSkillFilter('All');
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
            Filter sample internships, trainee programs, and early-career roles by skill, location, and work mode.
          </p>
        </div>
        <div className="text-xs font-medium text-[#65717D] font-[family-name:var(--font-mono)] tabular-nums">
          Showing {filtered.length} of {SAMPLE_OPPORTUNITIES.length} sample listings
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
          <div className="md:col-span-3">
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

          <div className="md:col-span-3">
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

      {/* Results Area */}
      {isLoading ? (
        <CardSkeleton count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Filter className="w-6 h-6" />}
          title="No matching opportunities found"
          description="Try broadening your search keywords or clearing one or more active location, work mode, or skill filters."
          actionLabel="Clear All Filters"
          onAction={resetFilters}
        />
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
              onSelect={onSelectOpportunity}
            />
          ))}
        </div>
      )}
    </div>
  );
};
