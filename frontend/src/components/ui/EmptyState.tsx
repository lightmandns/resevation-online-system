import React from 'react';
import { Sparkles } from 'lucide-react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-cream-300 bg-cream-50/80 px-6 py-12 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-100 text-gold-600">
      {icon ?? <Sparkles className="h-6 w-6" />}
    </div>
    <h3 className="font-serif text-xl text-sage-900">{title}</h3>
    {description && <p className="mt-1.5 max-w-md text-sm text-sage-600">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);
