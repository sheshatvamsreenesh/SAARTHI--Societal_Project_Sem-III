'use client';

import React from 'react';
import { SearchX } from 'lucide-react';
import { Button } from './Buttons';

export const CardSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-[#E6EDF4] rounded-xl p-5 space-y-4 animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-lg bg-[#EFF8FF]" />
            <div className="w-20 h-5 rounded bg-[#EFF8FF]" />
          </div>
          <div className="space-y-2">
            <div className="h-4 w-3/4 rounded bg-[#EFF8FF]" />
            <div className="h-3.5 w-1/2 rounded bg-[#F1F9FF]" />
          </div>
          <div className="h-3.5 w-2/3 rounded bg-[#F1F9FF]" />
          <div className="h-9 w-full rounded-lg bg-[#EFF8FF]" />
        </div>
      ))}
    </div>
  );
};

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}) => {
  return (
    <div className="bg-white border border-[#E6EDF4] rounded-xl px-6 py-12 text-center max-w-lg mx-auto">
      <div className="w-12 h-12 rounded-full bg-[#EFF8FF] text-[#0788F9] flex items-center justify-center mx-auto mb-4">
        {icon || <SearchX className="w-6 h-6" />}
      </div>
      <h3 className="text-base font-semibold text-[#101820] mb-1.5">{title}</h3>
      <p className="text-sm text-[#65717D] leading-relaxed mb-5">{description}</p>
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#001626]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="bg-white border border-[#E6EDF4] rounded-xl max-w-md w-full p-6 shadow-lg">
        <h3 id="confirm-dialog-title" className="text-lg font-semibold text-[#101820] mb-2">
          {title}
        </h3>
        <p className="text-sm text-[#65717D] leading-relaxed mb-6">{description}</p>
        <div className="flex items-center justify-end gap-3">
          <Button variant="outline" size="sm" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant="primary" size="sm" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
