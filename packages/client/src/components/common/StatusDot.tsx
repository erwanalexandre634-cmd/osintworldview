const dotColors: Record<string, string> = {
  active: 'bg-green-400 shadow-green-400/50',
  degraded: 'bg-yellow-400 shadow-yellow-400/50',
  offline: 'bg-red-400 shadow-red-400/50',
  demo: 'bg-blue-400 shadow-blue-400/50',
  online: 'bg-green-400 shadow-green-400/50',
  unknown: 'bg-gray-400 shadow-gray-400/50',
};

export function StatusDot({ status }: { status: string }) {
  const color = dotColors[status] || dotColors.unknown;
  return (
    <span className={`inline-block w-2 h-2 rounded-full shadow-sm ${color}`} />
  );
}
