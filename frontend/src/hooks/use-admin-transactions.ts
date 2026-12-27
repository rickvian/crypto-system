import { useCallback, useEffect, useState } from 'react';
import { useServices } from '../context/services-context';
import { extractApiErrorMessage, isAbortError } from '../services/http-client';
import { AdminTransaction, AdminTransactionsQuery, PaginationMeta } from '../types/api';

const EMPTY_META: PaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
};

export interface UseAdminTransactionsResult {
  data: AdminTransaction[];
  meta: PaginationMeta;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function useAdminTransactions(query: AdminTransactionsQuery): UseAdminTransactionsResult {
  const { adminApi } = useServices();
  const [data, setData] = useState<AdminTransaction[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const { page, limit, search, type, fromDate, toDate, sortBy, sortOrder } = query;

  const retry = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    adminApi
      .listTransactions(
        { page, limit, search, type, fromDate, toDate, sortBy, sortOrder },
        { signal: controller.signal },
      )
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }
        setData(response.data);
        setMeta(response.meta);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) {
          return;
        }
        setError(extractApiErrorMessage(err, 'Failed to load transactions.'));
        setLoading(false);
      });

    return () => controller.abort();
  }, [adminApi, page, limit, search, type, fromDate, toDate, sortBy, sortOrder, reloadNonce]);

  return { data, meta, loading, error, retry };
}
