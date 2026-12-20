import { Alert, Button, Card, Space, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { TransactionsFilters, TypeFilterValue } from '../components/TransactionsFilters';
import { TransactionsTable } from '../components/TransactionsTable';
import { useAdminTransactions } from '../hooks/use-admin-transactions';
import { AdminTransactionSortBy, SortOrder } from '../types/api';

const SEARCH_DEBOUNCE_MS = 250;

interface TransactionsQueryState {
  page: number;
  limit: number;
  type: TypeFilterValue;
  fromDate: string;
  toDate: string;
  sortBy: AdminTransactionSortBy;
  sortOrder: SortOrder;
}

const INITIAL_QUERY_STATE: TransactionsQueryState = {
  page: 1,
  limit: 10,
  type: 'ALL',
  fromDate: '',
  toDate: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

export function TransactionsPage() {
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [queryState, setQueryState] = useState<TransactionsQueryState>(INITIAL_QUERY_STATE);

  useEffect(() => {
    const trimmed = searchInput.trim();
    const timer = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setQueryState((state) => (state.page === 1 ? state : { ...state, page: 1 }));
        }
        return trimmed;
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, meta, loading, error, retry } = useAdminTransactions({
    page: queryState.page,
    limit: queryState.limit,
    search: debouncedSearch || undefined,
    type: queryState.type === 'ALL' ? undefined : queryState.type,
    fromDate: queryState.fromDate || undefined,
    toDate: queryState.toDate || undefined,
    sortBy: queryState.sortBy,
    sortOrder: queryState.sortOrder,
  });

  const handleTypeChange = (type: TypeFilterValue) => {
    setQueryState((prev) => ({ ...prev, type, page: 1 }));
  };

  const handleFromDateChange = (fromDate: string) => {
    setQueryState((prev) => ({ ...prev, fromDate, page: 1 }));
  };

  const handleToDateChange = (toDate: string) => {
    setQueryState((prev) => ({ ...prev, toDate, page: 1 }));
  };

  const handleReset = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setQueryState((prev) => ({
      ...INITIAL_QUERY_STATE,
      limit: prev.limit,
      sortBy: prev.sortBy,
      sortOrder: prev.sortOrder,
    }));
  };

  const handlePageChange = (page: number, limit: number) => {
    setQueryState((prev) => ({
      ...prev,
      page: limit !== prev.limit ? 1 : page,
      limit,
    }));
  };

  const handleSortChange = (sortBy: AdminTransactionSortBy, sortOrder: SortOrder) => {
    setQueryState((prev) => ({ ...prev, sortBy, sortOrder, page: 1 }));
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Transactions
      </Typography.Title>

      <Card>
        <TransactionsFilters
          search={searchInput}
          type={queryState.type}
          fromDate={queryState.fromDate}
          toDate={queryState.toDate}
          onSearchChange={setSearchInput}
          onTypeChange={handleTypeChange}
          onFromDateChange={handleFromDateChange}
          onToDateChange={handleToDateChange}
          onReset={handleReset}
        />

        {error && (
          <Alert
            type="error"
            showIcon
            message="Could not load transactions"
            description={error}
            style={{ marginBottom: 16 }}
            action={
              <Button size="small" onClick={retry}>
                Retry
              </Button>
            }
          />
        )}

        <TransactionsTable
          data={data}
          meta={meta}
          loading={loading}
          sortBy={queryState.sortBy}
          sortOrder={queryState.sortOrder}
          onPageChange={handlePageChange}
          onSortChange={handleSortChange}
        />
      </Card>
    </Space>
  );
}
