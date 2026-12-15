'use client';

import React from 'react';
import { Briefcase, GraduationCap } from 'lucide-react';

/** Student / HR selector shown on the login and registration cards. */
export const AccountTypeSwitch: React.FC<{
  active: 'student' | 'hr';
  mode: 'login' | 'register';
  onNavigate: (path: string) => void;
}> = ({ active, mode, onNavigate }) => {
  const options = [
    { key: 'student' as const, label: 'Student', icon: GraduationCap, path: mode === 'login' ? '/login' : '/register' },
    { key: 'hr' as const, label: 'HR / Recruiter', icon: Briefcase, path: mode === 'login' ? '/hr/login' : '/hr/register' },
  ];
  return (
    <div role="tablist" aria-label="Account type" className="grid grid-cols-2 gap-1 p-1 mb-6 bg-[#F1F9FF] border border-[#D8ECFF] rounded-xl">
      {options.map(({ key, label, icon: Icon, path }) => {
        const selected = key === active;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => !selected && onNavigate(path)}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
              selected ? 'bg-white text-[#0788F9] shadow-sm border border-[#D8ECFF]' : 'text-[#65717D] hover:text-[#101820]'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
};
