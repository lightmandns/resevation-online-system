import React from 'react';

export const SkeletonCard: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="overflow-hidden rounded-2xl border border-cream-200 bg-cream-50 shadow-soft"
      >
        <div className="h-48 w-full skeleton-shimmer" />
        <div className="space-y-3 p-5">
          <div className="h-5 w-2/3 rounded-lg skeleton-shimmer" />
          <div className="h-3.5 w-full rounded-lg skeleton-shimmer" />
          <div className="h-3.5 w-4/5 rounded-lg skeleton-shimmer" />
          <div className="flex items-center justify-between pt-2">
            <div className="h-5 w-24 rounded-lg skeleton-shimmer" />
            <div className="h-9 w-28 rounded-full skeleton-shimmer" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const SkeletonStatGrid: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="rounded-2xl border border-cream-200 bg-cream-50 p-5 shadow-soft">
        <div className="h-3 w-24 rounded skeleton-shimmer" />
        <div className="mt-3 h-8 w-32 rounded-lg skeleton-shimmer" />
        <div className="mt-2 h-3 w-20 rounded skeleton-shimmer" />
      </div>
    ))}
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 5,
}) => (
  <div className="overflow-hidden rounded-2xl border border-cream-200 bg-cream-50 shadow-soft">
    <div className="border-b border-cream-200 bg-sage-50/70 px-5 py-3.5">
      <div className="h-4 w-48 rounded skeleton-shimmer" />
    </div>
    <div className="divide-y divide-cream-200">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-4 px-5 py-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <div key={c} className="h-4 rounded skeleton-shimmer" />
          ))}
        </div>
      ))}
    </div>
  </div>
);
