import DailyReport from '../components/DailyReport'
import DeviceTable from '../components/DeviceTable'

export default function Reports({ devices, mode }) {
  const isLive = mode === 'live'

  return (
    <div className="page-enter">
      <div className="page-title">{isLive ? 'Live Infrastructure Reports' : 'Dataset Performance Reports'}</div>
      <div className="page-sub">{isLive ? 'Instant AI generation from live telemetry' : 'Static CSV dataset performance audit'}</div>

      <DailyReport mode={mode} />
      <DeviceTable devices={devices} />
    </div>
  )
}