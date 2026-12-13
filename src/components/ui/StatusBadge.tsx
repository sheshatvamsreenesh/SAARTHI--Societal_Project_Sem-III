import React from 'react';
import { AlertCircle, CheckCircle2, Clock, Info, MinusCircle } from 'lucide-react';

export type StatusTone = 'blue' | 'green' | 'amber' | 'red' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  showIcon?: boolean;
  className?: string;
}

const TONE_MAP: Record<StatusTone, string> = {
  blue: 'bg-[#F1F9FF] text-[#0788F9] border-[#D8ECFF]',
  green: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  amber: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  red: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  neutral: 'bg-[#F8FAFC] text-[#65717D] border-[#E6EDF4]',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = 'blue',
  showIcon = true,
  className = '',
}) => {
  const Icon =
    tone === 'green'
      ? CheckCircle2
      : tone === 'amber'
      ? Clock
      : tone === 'red'
      ? AlertCircle
      : tone === 'neutral'
      ? MinusCircle
      : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${TONE_MAP[tone]} ${className}`}
    >
      {showIcon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
};
