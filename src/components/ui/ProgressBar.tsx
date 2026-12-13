import React from 'react';

interface ProgressBarProps {
  value: number;
  label?: string;
  showPercentage?: boolean;
  height?: 'sm' | 'md';
  tone?: 'blue' | 'green' | 'amber';
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  label,
  showPercentage = true,
  height = 'md',
  tone = 'blue',
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const barColor =
    tone === 'green' ? 'bg-[#16A34A]' : tone === 'amber' ? 'bg-[#D97706]' : 'bg-[#0788F9]';

  return (
    <div className="w-full space-y-1.5">
      {(label || showPercentage) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label ? <span className="font-medium text-[#101820]">{label}</span> : <span />}
          {showPercentage && (
            <span className="font-[family-name:var(--font-mono)] tabular-nums font-medium text-[#65717D]">
              {clamped}%
            </span>
          )}
        </div>
      )}
      <div
        className={`w-full bg-[#EFF8FF] border border-[#E6EDF4] rounded-full overflow-hidden ${
          height === 'sm' ? 'h-2' : 'h-2.5'
        }`}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};
