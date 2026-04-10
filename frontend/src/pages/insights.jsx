import Recommendations from '../components/Recommendations'
import AnomalyExplainer from '../components/AnomalyExplainer'
import AIChat from '../components/AIChat'
import ForecastChart from '../components/ForecastChart'

export default function Insights({ devices, summary, mode }) {
  const isLive = mode === 'live'
  
  return (
    <div className="page-enter">
      <div className="page-title">{isLive ? 'Live AI Insights' : 'Dataset AI analysis'}</div>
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