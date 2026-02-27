import { useMemo } from 'react';
import { useStore } from '../store';
import type { Alert } from '../types';

export function useAlerts(severity?: string): Alert[] {
  const alerts = useStore(s => s.alerts);
  return useMemo(() => {
    if (!severity) return alerts;
    return alerts.filter(a => a.severity === severity);
  }, [alerts, severity]);
}
