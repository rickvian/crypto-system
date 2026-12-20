import { useCallback, useEffect, useState } from 'react';
import { useServices } from '../context/services-context';
import { extractApiErrorMessage, isAbortError } from '../services/http-client';
import { AdminAnalyticsSummary, TopUser } from '../types/api';

export interface UseAdminAnalyticsResult {
  summary: AdminAnalyticsSummary | null;
  topUsers: TopUser[];
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function useAdminAnalytics(days: number): UseAdminAnalyticsResult {
  const { adminApi, reportsApi } = useServices();
  const [summary, setSummary] = useState<AdminAnalyticsSummary | null>(null);
  const [topUsers, setTopUsers] = useState<TopUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const retry = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    Promise.all([
      adminApi.getAnalyticsSummary({ days }, { signal: controller.signal }),
      reportsApi.getTopUsers({ signal: controller.signal }),
    ])
      .then(([summaryData, topUsersData]) => {
        if (controller.signal.aborted) {
          return;
        }
        setSummary(summaryData);
        setTopUsers(topUsersData);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) {
          return;
        }
        setError(extractApiErrorMessage(err, 'Failed to load dashboard analytics.'));
        setLoading(false);
      });

    return () => controller.abort();
  }, [adminApi, reportsApi, days, reloadNonce]);

  return { summary, topUsers, loading, error, retry };
}
