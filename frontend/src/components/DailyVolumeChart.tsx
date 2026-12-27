import { LineChart } from '@mui/x-charts/LineChart';
import { Card, Empty } from 'antd';
import { DailyVolumePoint } from '../types/api';

export interface DailyVolumeChartProps {
  dailyVolume: DailyVolumePoint[];
  days: number;
}

export function DailyVolumeChart({ dailyVolume, days }: DailyVolumeChartProps) {
  const hasData = dailyVolume.length > 0;
  const xLabels = dailyVolume.map((point) => point.date);
  const topupSeries = dailyVolume.map((point) => point.topupVolume);
  const transferSeries = dailyVolume.map((point) => point.transferVolume);

  return (
    <Card title={`Daily Transaction Volume (Last ${days} Days, UTC)`}>
      {!hasData ? (
        <Empty description="No daily volume data available." />
      ) : (
        <div style={{ width: '100%', overflowX: 'auto' }} aria-label="Daily volume chart">
          <LineChart
            xAxis={[{ scaleType: 'point', data: xLabels }]}
            series={[
              { data: topupSeries, label: 'Topup Volume', color: '#52c41a' },
              { data: transferSeries, label: 'Transfer Volume', color: '#1677ff' },
            ]}
            height={300}
          />
        </div>
      )}
    </Card>
  );
}
