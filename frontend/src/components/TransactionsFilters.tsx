import { ClearOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Col, Input, Row, Select } from 'antd';
import { TransactionType } from '../types/api';

export type TypeFilterValue = 'ALL' | TransactionType;

export interface TransactionsFiltersProps {
  search: string;
  type: TypeFilterValue;
  fromDate: string;
  toDate: string;
  onSearchChange: (value: string) => void;
  onTypeChange: (value: TypeFilterValue) => void;
  onFromDateChange: (value: string) => void;
  onToDateChange: (value: string) => void;
  onReset: () => void;
}

export function TransactionsFilters({
  search,
  type,
  fromDate,
  toDate,
  onSearchChange,
  onTypeChange,
  onFromDateChange,
  onToDateChange,
  onReset,
}: TransactionsFiltersProps) {
  const hasActiveFilters =
    search.trim().length > 0 || type !== 'ALL' || fromDate.length > 0 || toDate.length > 0;

  return (
    <Row gutter={[12, 12]} align="middle" style={{ marginBottom: 16 }}>
      <Col xs={24} md={8}>
        <Input
          aria-label="Search by username"
          placeholder="Search sender or recipient..."
          prefix={<SearchOutlined aria-hidden="true" />}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          allowClear
        />
      </Col>
      <Col xs={24} sm={8} md={5}>
        <Select<TypeFilterValue>
          aria-label="Filter by transaction type"
          style={{ width: '100%' }}
          value={type}
          onChange={onTypeChange}
          options={[
            { label: 'All Types', value: 'ALL' },
            { label: 'Topup', value: 'TOPUP' },
            { label: 'Transfer', value: 'TRANSFER' },
          ]}
        />
      </Col>
      <Col xs={12} sm={8} md={4}>
        <Input
          type="date"
          aria-label="From date"
          value={fromDate}
          onChange={(event) => onFromDateChange(event.target.value)}
        />
      </Col>
      <Col xs={12} sm={8} md={4}>
        <Input
          type="date"
          aria-label="To date"
          value={toDate}
          onChange={(event) => onToDateChange(event.target.value)}
        />
      </Col>
      <Col xs={24} md={3}>
        <Button
          icon={<ClearOutlined />}
          onClick={onReset}
          disabled={!hasActiveFilters}
          block
          aria-label="Reset filters"
        >
          Reset
        </Button>
      </Col>
    </Row>
  );
}
