import Recommendations from '../components/Recommendations'
import AnomalyExplainer from '../components/AnomalyExplainer'
import AIChat from '../components/AIChat'
import ForecastChart from '../components/ForecastChart'
import LiveRefreshTimer from '../components/LiveRefreshTimer'
import RegionBadge from '../components/RegionBadge'

export default function Insights({ devices, summary, mode, dataVersion = 0, liveInterval = 5, lastLivePushAt }) {
  const isLive = mode === 'live'
  
  return (
    <div className="page-enter">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div className="page-title">{isLive ? 'Live AI Insights' : 'Dataset AI analysis'}</div>
          {isLive && <RegionBadge />}
          {isLive && (
            <LiveRefreshTimer dataVersion={dataVersion} interval={liveInterval} lastLivePushAt={lastLivePushAt} />
          )}
        </div>
      </div>
      <div className="page-sub">{isLive ? 'Real-time anomaly detection and short-term forecasting' : 'Long-term trend analysis based on CSV history'}</div>

      <ForecastChart mode={mode} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
        <Recommendations mode={mode} />
        <AnomalyExplainer devices={devices} mode={mode} />
      </div>

      <AIChat devices={devices} summary={summary} mode={mode} />
    </div>
  )
}