import {
  ArrowUpOutlined,
  SwapOutlined,
  TeamOutlined,
  TransactionOutlined,
} from '@ant-design/icons';
import { Card, Col, Row, Statistic } from 'antd';
import { AdminAnalyticsSummary } from '../types/api';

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
            value={totalVolume}
            precision={2}
            prefix={<SwapOutlined aria-hidden="true" />}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} lg={6}>
        <Card>
          <Statistic
            title="Topup vs Transfer Volume"
            value={totals.topupVolume}
            precision={2}
            prefix={<ArrowUpOutlined aria-hidden="true" />}
            suffix={` / ${totals.transferVolume.toFixed(2)}`}
          />
        </Card>
      </Col>
    </Row>
  );
}
