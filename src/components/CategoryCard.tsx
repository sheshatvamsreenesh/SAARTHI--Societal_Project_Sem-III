'use client';

import React from 'react';
import {
  BrainCircuit,
  Briefcase,
  Code2,
  Cog,
  Compass,
  FlaskConical,
  Landmark,
  Megaphone,
  PenTool,
} from 'lucide-react';
import { OpportunityCategory } from '../types/saarthi';

interface CategoryCardProps {
  category: OpportunityCategory;
  onSelect: (categoryName: string) => void;
}

const ICON_MAP = {
  Code2,
  BrainCircuit,
  PenTool,
  Briefcase,
  Megaphone,
  Landmark,
  Cog,
  FlaskConical,
  Compass,
};

export const CategoryCard: React.FC<CategoryCardProps> = ({ category, onSelect }) => {
  const Icon = ICON_MAP[category.iconName];

  return (
    <button
      type="button"
      onClick={() => onSelect(category.name)}
      className="text-left bg-white border border-[#E6EDF4] rounded-xl p-6 transition-all duration-150 hover:border-[#0788F9]/60 hover:shadow-[0_6px_20px_rgba(7,136,249,0.07)] flex items-start gap-4 cursor-pointer group"
    >
      <div className="w-11 h-11 rounded-lg bg-[#EFF8FF] text-[#0788F9] group-hover:bg-[#0788F9] group-hover:text-white transition-colors duration-150 flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-[#101820] mb-1 group-hover:text-[#0788F9] transition-colors">
          {category.name}
        </h3>
        <p className="text-sm text-[#65717D] leading-relaxed">
          {category.description}
        </p>
      </div>
    </button>
  );
};
