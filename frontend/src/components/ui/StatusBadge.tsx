import React from 'react';
import { formatStatusLabel, getStatusTone } from '../../utils/format';

interface StatusBadgeProps {
  status: string | null | undefined;
  label?: string;
  className?: string;
}

const TONE_CLASSES = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-gold-100 text-gold-700 border-gold-300/70',
  danger: 'bg-red-50 text-red-700 border-red-200',
  info: 'bg-sage-100 text-sage-800 border-sage-200',
  neutral: 'bg-cream-200/80 text-sage-700 border-cream-300',
};

const DOT_CLASSES = {
  success: 'bg-emerald-600',
  warning: 'bg-gold-500 animate-pulse',
  danger: 'bg-red-500',
  info: 'bg-sage-600',
  neutral: 'bg-sage-400',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, className = '' }) => {
  const tone = getStatusTone(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[tone]}`} />
      {label ?? formatStatusLabel(status)}
    </span>
  );
};
