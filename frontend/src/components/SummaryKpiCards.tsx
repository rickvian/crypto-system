import {
  ArrowUpOutlined,
  SwapOutlined,
  TeamOutlined,
  TransactionOutlined,
} from '@ant-design/icons';
import { Card, Col, Row, Statistic } from 'antd';
import { AdminAnalyticsSummary } from '../types/api';
import { formatAmount } from '../utils/format-amount';

export interface SummaryKpiCardsProps {
  summary: AdminAnalyticsSummary;
}

export function SummaryKpiCards({ summary }: SummaryKpiCardsProps) {
  const { totals, typeBreakdown } = summary;
  const totalVolume = totals.topupVolume + totals.transferVolume;
  const topupStats = typeBreakdown.find((item) => item.type === 'TOPUP');
  const transferStats = typeBreakdown.find((item) => item.type === 'TRANSFER');

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} lg={6}>
        <Card>
          <Statistic
            title="Total Users"
            value={totals.users}
            prefix={<TeamOutlined aria-hidden="true" />}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card>
          <Statistic
            title="Total Transactions"
            value={totals.transactions}
            prefix={<TransactionOutlined aria-hidden="true" />}
            suffix={`(${topupStats?.count ?? 0} topup / ${transferStats?.count ?? 0} transfer)`}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card>
          <Statistic
            title="Total Volume"
            value={formatAmount(totalVolume)}
            prefix={<SwapOutlined aria-hidden="true" />}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card>
          <Statistic
            title="Topup vs Transfer Volume"
            value={formatAmount(totals.topupVolume)}
            prefix={<ArrowUpOutlined aria-hidden="true" />}
            suffix={` / ${formatAmount(totals.transferVolume)}`}
          />
        </Card>
      </Col>
    </Row>
  );
}
