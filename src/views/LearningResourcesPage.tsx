'use client';

import React, { useMemo, useState } from 'react';
import { BookOpen, Clock, ExternalLink } from 'lucide-react';
import { ProgressBar } from '../components/ui/ProgressBar';
import { EmptyState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { LearningResource } from '../types/saarthi';

interface LearningResourcesPageProps {
  resources: LearningResource[];
  onUpdateStatus: (id: string, status: LearningResource['status']) => void;
}

const ResourceCard: React.FC<{ res: LearningResource; onUpdateStatus: LearningResourcesPageProps['onUpdateStatus'] }> = ({ res, onUpdateStatus }) => {
  const badgeTone =
    res.status === 'Completed'
      ? 'green'
      : res.status === 'In Progress'
      ? 'blue'
      : 'neutral';

  return (
    <article
      className="bg-white border border-[#E6EDF4] rounded-xl p-6 flex flex-col justify-between space-y-5"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#0788F9]">{res.category}</span>
          <StatusBadge label={res.status} tone={badgeTone} />
        </div>

        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#EFF8FF] text-[#0788F9] flex items-center justify-center shrink-0 mt-0.5">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#101820] leading-snug">
              {res.title}
            </h2>
            <p className="text-xs text-[#65717D] mt-0.5">
              {res.provider} · {res.format}
            </p>
          </div>
        </div>

        <p className="text-sm text-[#65717D] leading-relaxed">{res.description}</p>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#65717D]">
          <span className="inline-flex items-center gap-1 font-medium text-[#101820]">
            <Clock className="w-3.5 h-3.5 text-[#0788F9]" aria-hidden="true" />
            {res.duration}
          </span>
          <span>·</span>
          <span>Focus: {res.targetSkills.join(', ')}</span>
        </div>
      </div>

      <div className="pt-4 border-t border-[#E6EDF4] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label
            htmlFor={`status-${res.id}`}
            className="text-xs font-medium text-[#65717D]"
          >
            Progress:
          </label>
          <select
            id={`status-${res.id}`}
            value={res.status}
            onChange={(e) =>
              onUpdateStatus(res.id, e.target.value as LearningResource['status'])
            }
            className="bg-[#F8FBFF] border border-[#E6EDF4] rounded-md px-2.5 py-1.5 text-xs font-medium text-[#101820] focus:outline-none focus:border-[#0788F9]"
          >
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        <a
          href={res.referenceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0788F9] hover:text-[#0572D4]"
        >
          <span>{res.subject ? 'Watch on YouTube' : 'Open Reference'}</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
};

export const LearningResourcesPage: React.FC<LearningResourcesPageProps> = ({
  resources,
  onUpdateStatus,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(resources.map((r) => r.category)))],
    [resources]
  );

  const filtered = useMemo(
    () =>
      selectedCategory === 'All'
        ? resources
        : resources.filter((r) => r.category === selectedCategory),
    [resources, selectedCategory]
  );

  const guides = filtered.filter((r) => !r.subject);
  const subjects = Array.from(new Set(filtered.flatMap((r) => (r.subject ? [r.subject] : []))));

  const completedCount = resources.filter((r) => r.status === 'Completed').length;
  const completionPercent = Math.round((completedCount / Math.max(1, resources.length)) * 100);

  return (
    <div className="space-y-6">
      {/* Header & Overall Progress */}
      <div className="bg-white border border-[#E6EDF4] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1 max-w-xl">
          <h1 className="text-2xl font-bold text-[#101820] tracking-tight">
            Learning Resources
          </h1>
          <p className="text-sm text-[#65717D]">
            Curated guides and practice sets aligned with your skill verification gaps and target opportunities.
          </p>
        </div>

        <div className="w-full lg:w-72 shrink-0">
          <ProgressBar
            value={completionPercent}
            label={`${completedCount} of ${resources.length} resources completed`}
            tone={completionPercent === 100 ? 'green' : 'blue'}
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter learning resources by category">
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0788F9] border-[#0788F9] text-white'
                  : 'bg-white border-[#E6EDF4] text-[#65717D] hover:text-[#101820] hover:border-[#0788F9]/40'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Resource Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No learning resources in this category"
          description="Select All to inspect all available recommended study modules."
          actionLabel="Show All Resources"
          onAction={() => setSelectedCategory('All')}
        />
      ) : (
        <div className="space-y-8">
          {guides.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {guides.map((res) => <ResourceCard key={res.id} res={res} onUpdateStatus={onUpdateStatus} />)}
            </div>
          )}
          {subjects.length > 0 && (
            <section className="space-y-5" aria-labelledby="youtube-heading" data-testid="youtube-resources">
              <div className="space-y-1">
                <h2 id="youtube-heading" className="text-lg font-semibold text-[#101820]">YouTube Courses by Subject</h2>
                <p className="text-xs text-[#65717D]">Free videos on YouTube, by their original creators. They open on YouTube in a new tab.</p>
              </div>
              {subjects.map((subject) => (
                <div key={subject} className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#101820]">{subject}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {filtered.filter((r) => r.subject === subject).map((res) => <ResourceCard key={res.id} res={res} onUpdateStatus={onUpdateStatus} />)}
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
