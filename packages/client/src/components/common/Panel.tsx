import type { ReactNode } from 'react';

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-[#111827]/90 backdrop-blur-sm border border-[#1e293b] rounded-lg shadow-lg ${className}`}>
      {children}
    </div>
  );
}
