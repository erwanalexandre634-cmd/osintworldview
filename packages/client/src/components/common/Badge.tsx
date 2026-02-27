import type { DataSource } from '../../types';

const badgeStyles: Record<DataSource, string> = {
  real: 'bg-green-500/20 text-green-400 border-green-500/30',
  simulation: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  demo: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
};

const labels: Record<DataSource, string> = {
  real: 'REAL',
  simulation: 'SIM',
  demo: 'DEMO',
};

export function Badge({ source }: { source: DataSource }) {
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border ${badgeStyles[source]}`}>
      {labels[source]}
    </span>
  );
}
