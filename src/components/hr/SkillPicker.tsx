'use client';

import React, { useId, useState } from 'react';
import { X } from 'lucide-react';
import { SKILL_TAXONOMY } from '../../lib/skills/taxonomy';
import { Button } from '../ui/Buttons';

const SUGGESTIONS = Array.from(new Set(SKILL_TAXONOMY.map((s) => s.name))).sort((a, b) => a.localeCompare(b));
const MAX_SKILLS = 20;

/** Skills as removable tags: suggestions from SAARTHI's skill list, custom skills allowed. */
export const SkillPicker: React.FC<{
  label: string;
  helperText: string;
  value: string[];
  onChange: (skills: string[]) => void;
  error?: string;
}> = ({ label, helperText, value, onChange, error }) => {
  const id = useId();
  const [draft, setDraft] = useState('');

  const add = (text: string) => {
    const next = [...value];
    for (const part of text.split(',')) {
      const skill = part.trim().replace(/\s+/g, ' ').slice(0, 60);
      if (skill && next.length < MAX_SKILLS && !next.some((s) => s.toLowerCase() === skill.toLowerCase())) next.push(skill);
    }
    setDraft('');
    if (next.length !== value.length) onChange(next);
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-[#101820]">{label}</label>
      <div className="flex gap-2">
        <input
          id={id}
          list={`${id}-list`}
          value={draft}
          autoComplete="off"
          placeholder="Type a skill, then press Enter"
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-help`}
          onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setDraft(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
            }
          }}
          // A typed skill is kept even if the recruiter goes straight to Publish.
          onBlur={() => add(draft)}
          className={`w-full bg-white border ${error ? 'border-[#DC2626]' : 'border-[#E6EDF4] focus:border-[#0788F9]'} rounded-lg px-3.5 py-2.5 text-sm text-[#101820] focus:outline-none`}
        />
        <Button size="sm" variant="outline" disabled={!draft.trim()} onClick={() => add(draft)}>Add</Button>
      </div>
      <datalist id={`${id}-list`}>
        {SUGGESTIONS.map((s) => <option key={s} value={s} />)}
      </datalist>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2 pt-1" aria-label={`${label}: added`}>
          {value.map((skill) => (
            <li key={skill} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 text-xs font-medium text-[#101820] bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg">
              {skill}
              <button type="button" aria-label={`Remove ${skill}`} onClick={() => onChange(value.filter((s) => s !== skill))} className="p-1 text-[#65717D] hover:text-[#B91C1C] cursor-pointer">
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error ? <p className="text-xs text-[#DC2626]">{error}</p> : <p id={`${id}-help`} className="text-xs text-[#65717D]">{helperText}</p>}
    </div>
  );
};
