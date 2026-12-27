import { BarChart } from '@mui/x-charts/BarChart';
import { Card, Empty } from 'antd';
import { TopUser } from '../types/api';

export interface TopUsersChartProps {
  topUsers: TopUser[];
}

export function TopUsersChart({ topUsers }: TopUsersChartProps) {
  const hasUsers = topUsers.length > 0;
  const usernames = topUsers.map((item) => item.username);
  const values = topUsers.map((item) => item.transacted_value);

  return (
    <Card title="Top Users by Outbound Transfer Value">
      {!hasUsers ? (
        <Empty description="No users available yet." />
      ) : (
        <div style={{ width: '100%', overflowX: 'auto' }} aria-label="Top users chart">
          <BarChart
            layout="horizontal"
            yAxis={[{ scaleType: 'band', data: usernames }]}
            series={[{ data: values, label: 'Transacted Value', color: '#722ed1' }]}
            height={300}
            margin={{ left: 100 }}
          />
        </div>
      )}
    </Card>
  );
}
