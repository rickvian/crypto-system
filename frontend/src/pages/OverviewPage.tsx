import { ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Col, Row, Segmented, Space, Spin, Typography } from 'antd';
import { useState } from 'react';
import { DailyVolumeChart } from '../components/DailyVolumeChart';
import { SummaryKpiCards } from '../components/SummaryKpiCards';
import { TopUsersChart } from '../components/TopUsersChart';
import { TypeBreakdownChart } from '../components/TypeBreakdownChart';
import { useAdminAnalytics } from '../hooks/use-admin-analytics';

const DAY_WINDOW_OPTIONS = [
  { label: '7 Days', value: 7 },
  { label: '14 Days', value: 14 },
  { label: '30 Days', value: 30 },
];

export function OverviewPage() {
  const [days, setDays] = useState<number>(30);
  const { summary, topUsers, loading, error, retry } = useAdminAnalytics(days);

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Row justify="space-between" align="middle" gutter={[16, 16]}>
        <Col>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Overview
          </Typography.Title>
        </Col>
        <Col>
          <Space>
            <Segmented<number>
              aria-label="Analytics time window"
              options={DAY_WINDOW_OPTIONS}
              value={days}
              onChange={(value) => setDays(value)}
            />
            <Button icon={<ReloadOutlined />} onClick={retry} loading={loading} aria-label="Refresh">
              Refresh
            </Button>
          </Space>
        </Col>
      </Row>

      {error && (
        <Alert
          type="error"
          showIcon
          message="Could not load analytics"
          description={error}
          action={
            <Button size="small" onClick={retry}>
              Retry
            </Button>
          }
        />
      )}

      {loading && !summary ? (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            padding: '64px 0',
          }}
          role="status"
          aria-label="Loading analytics"
        >
          <Spin size="large" tip="Loading analytics..." />
        </div>
      ) : (
        summary && (
          <>
            <SummaryKpiCards summary={summary} />
            <Row gutter={[16, 16]}>
              <Col xs={24} xl={15}>
                <DailyVolumeChart dailyVolume={summary.dailyVolume} days={days} />
              </Col>
              <Col xs={24} xl={9}>
                <TypeBreakdownChart typeBreakdown={summary.typeBreakdown} />
              </Col>
            </Row>
            <TopUsersChart topUsers={topUsers} />
          </>
        )
      )}
    </Space>
  );
}
