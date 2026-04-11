import { useState, useEffect } from 'react'
import axios from 'axios'

const API = 'http://localhost:8005'

export default function AlertBanner({ mode = 'dataset' }) {
  const [alerts, setAlerts] = useState([])
  const [dismissed, setDismissed] = useState([])

  const fetchAlerts = async () => {
    try {
      const q = mode === 'live' ? 'live' : 'dataset'
      const res = await axios.get(`${API}/api/alerts`, { params: { mode: q } })
      setAlerts(res.data)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    setDismissed([])
    fetchAlerts()
    const interval = setInterval(fetchAlerts, 10000)
    return () => clearInterval(interval)
  }, [mode])

  const visibleRows = alerts
    .map((alert, idx) => ({ alert, idx }))
    .filter(({ idx }) => !dismissed.includes(idx))
  if (visibleRows.length === 0) return null

  const criticalCount = visibleRows.filter(({ alert }) => alert.severity === 'critical').length
  const highCount = visibleRows.filter(({ alert }) => alert.severity === 'high').length

  return (
    <div style={{ marginBottom: '1.25rem', background: '#18181b', border: '1px solid #27272a', borderRadius: '10px', overflow: 'hidden' }}>
      <div style={{ 
        padding: '10px 16px', 
        background: criticalCount > 0 ? 'rgba(239,68,68,0.08)' : 'rgba(245,158,11,0.08)', 
        borderBottom: '1px solid #27272a', 
        display: 'flex', justifyContent: 'space-between', alignItems: 'center' 
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '13px', fontWeight: '600', color: criticalCount > 0 ? '#f87171' : '#fbbf24' }}>
            {visibleRows.length} Active System Alerts
          </span>
          <span style={{ fontSize: '11px', color: '#abc4a9', background: '#0d1117', padding: '3px 8px', borderRadius: '12px', border: '1px solid #27272a' }}>
            {criticalCount} Critical, {highCount} High
          </span>
        </div>
        <button onClick={() => setDismissed(alerts.map((_, i) => i))} 
          style={{ 
            background: 'transparent', border: '1px solid #10b981', color: '#10b981', 
            fontSize: '11px', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer'
          }}>
          Dismiss All
        </button>
      </div>
      
      <div style={{ maxHeight: '160px', overflowY: 'auto', padding: '8px' }}>
        {visibleRows.map(({ alert, idx }) => (
          <div key={`${alert.device}-${idx}`} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '.6rem .8rem', borderRadius: '6px', marginBottom: '4px',
            background: alert.severity === 'critical' ? 'rgba(239,68,68,0.05)' : 'rgba(245,158,11,0.05)',
            border: `1px solid ${alert.severity === 'critical' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)'}`
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0,
                background: alert.severity === 'critical' ? '#ef4444' : '#f59e0b',
              }}></div>
              <div>
                <span style={{
                  fontSize: '11px', fontWeight: '700', letterSpacing: '.04em',
                  textTransform: 'uppercase', marginRight: '8px',
                  color: alert.severity === 'critical' ? '#f87171' : '#fbbf24'
                }}>
                  {alert.severity}
                </span>
                <span style={{ fontSize: '13px', color: '#cbd5e1' }}>{alert.message}</span>
              </div>
            </div>
            <button onClick={() => setDismissed(d => [...d, idx])}
              style={{
                background: 'transparent', border: 'none', color: '#10b981',
                cursor: 'pointer', fontSize: '14px', padding: '0 4px', flexShrink: 0
              }}>✕</button>
          </div>
        ))}
      </div>
    </div>
  )
}