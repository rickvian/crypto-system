import { PieChart } from '@mui/x-charts/PieChart';
import { Card, Empty, Space, Typography } from 'antd';
import { TypeBreakdownPoint } from '../types/api';
import { formatAmount } from '../utils/format-amount';

export interface TypeBreakdownChartProps {
  typeBreakdown: TypeBreakdownPoint[];
}

export function TypeBreakdownChart({ typeBreakdown }: TypeBreakdownChartProps) {
  const totalVolume = typeBreakdown.reduce((acc, item) => acc + item.volume, 0);
  const totalCount = typeBreakdown.reduce((acc, item) => acc + item.count, 0);
  const hasActivity = totalVolume > 0 || totalCount > 0;

  const pieData = typeBreakdown.map((item, idx) => ({
    id: idx,
    value: item.volume,
    label: `${item.type} (${item.count})`,
    color: item.type === 'TOPUP' ? '#52c41a' : '#1677ff',
  }));

  return (
    <Card title="Transaction Type Breakdown">
      {!hasActivity ? (
        <Empty description="No transactions recorded yet." />
      ) : (
        <Space direction="vertical" style={{ width: '100%' }} align="center">
          <div aria-label="Type breakdown chart">
            <PieChart
              series={[
                {
                  data: pieData,
                  innerRadius: 45,
                  outerRadius: 100,
                  paddingAngle: 2,
                },
              ]}
              width={360}
              height={260}
            />
          </div>
          <Typography.Text type="secondary">
            Total recorded volume: {formatAmount(totalVolume)} across {totalCount} transactions
          </Typography.Text>
        </Space>
      )}
    </Card>
  );
}
