import { Empty, Table, Tag } from 'antd';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import type { SorterResult } from 'antd/es/table/interface';
import {
  AdminTransaction,
  AdminTransactionSortBy,
  PaginationMeta,
  SortOrder,
  TransactionType,
} from '../types/api';
import { formatAmount } from '../utils/format-amount';

export interface TransactionsTableProps {
  data: AdminTransaction[];
  meta: PaginationMeta;
  loading: boolean;
  sortBy: AdminTransactionSortBy;
  sortOrder: SortOrder;
  onPageChange: (page: number, limit: number) => void;
  onSortChange: (sortBy: AdminTransactionSortBy, sortOrder: SortOrder) => void;
}

function toAntdSortOrder(active: boolean, sortOrder: SortOrder): 'ascend' | 'descend' | null {
  if (!active) {
    return null;
  }
  return sortOrder === 'asc' ? 'ascend' : 'descend';
}

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

export function TransactionsTable({
  data,
  meta,
  loading,
  sortBy,
  sortOrder,
  onPageChange,
  onSortChange,
}: TransactionsTableProps) {
  const columns: ColumnsType<AdminTransaction> = [
    {
      title: 'Created At',
      dataIndex: 'createdAt',
      key: 'createdAt',
      sorter: true,
      sortOrder: toAntdSortOrder(sortBy === 'createdAt', sortOrder),
      render: (value: string) => formatDateTime(value),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      sorter: true,
      sortOrder: toAntdSortOrder(sortBy === 'type', sortOrder),
      render: (type: TransactionType) => (
        <Tag color={type === 'TOPUP' ? 'green' : 'blue'}>{type}</Tag>
      ),
    },
    {
      title: 'From',
      dataIndex: 'fromUsername',
      key: 'fromUsername',
      render: (value: string | null) => value ?? '-',
    },
    {
      title: 'To',
      dataIndex: 'toUsername',
      key: 'toUsername',
    },
    {
      title: 'Amount',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      sorter: true,
      sortOrder: toAntdSortOrder(sortBy === 'amount', sortOrder),
      render: (amount: number) => formatAmount(amount),
    },
  ];

  const handleTableChange = (
    pagination: TablePaginationConfig,
    _filters: Record<string, unknown>,
    sorter: SorterResult<AdminTransaction> | SorterResult<AdminTransaction>[],
    extra: { action: 'paginate' | 'sort' | 'filter' },
  ) => {
    const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter;
    if (extra.action === 'sort') {
      const field = activeSorter?.field;
      const isSortableField = field === 'createdAt' || field === 'amount' || field === 'type';
      // A third click clears the column sort (order becomes undefined); fall back to the default.
      const nextSortBy: AdminTransactionSortBy =
        isSortableField && activeSorter?.order ? field : 'createdAt';
      const nextSortOrder: SortOrder = activeSorter?.order === 'ascend' ? 'asc' : 'desc';
      if (nextSortBy !== sortBy || nextSortOrder !== sortOrder) {
        onSortChange(nextSortBy, nextSortOrder);
      }
      return;
    }

    const nextPage = pagination.current ?? meta.page;
    const nextLimit = pagination.pageSize ?? meta.limit;
    if (nextPage !== meta.page || nextLimit !== meta.limit) {
      onPageChange(nextPage, nextLimit);
    }
  };

  return (
    <Table<AdminTransaction>
      rowKey="id"
      columns={columns}
      dataSource={data}
      loading={loading}
      onChange={handleTableChange}
      pagination={{
        current: meta.page,
        pageSize: meta.limit,
        total: meta.total,
        showSizeChanger: true,
        pageSizeOptions: ['10', '20', '50'],
        showTotal: (total) => `${total} transactions`,
      }}
      locale={{
        emptyText: <Empty description="No transactions match the current filters." />,
      }}
      scroll={{ x: 640 }}
    />
  );
}
