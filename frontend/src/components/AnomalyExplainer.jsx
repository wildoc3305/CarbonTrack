import { useState, useEffect } from 'react'
import axios from 'axios'

const API = 'http://localhost:8005'

export default function AnomalyExplainer({ devices, mode }) {
  const [anomalies, setAnomalies] = useState([])
  const [open, setOpen] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAnomalies = async () => {
    setLoading(false) // Temporarily set false to show loading message
    setLoading(true)
    setError('')
    try {
      const res = await axios.get(`${API}/api/ai/anomalies?mode=${mode}`)
      setAnomalies(res.data)
    } catch (err) {
      setError('Failed to load anomalies. Click retry.')
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchAnomalies()
  }, [mode])

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <span style={{ fontSize: '14px', fontWeight: '500', color: '#fafafa' }}>Anomaly explainer</span>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', background: 'rgba(16,185,129,0.15)', color: '#96be8c', padding: '2px 8px', borderRadius: '6px', border: '1px solid rgba(16,185,129,0.25)' }}>AI</span>
          <button onClick={fetchAnomalies}
            style={{ fontSize: '11px', padding: '2px 10px', borderRadius: '6px', border: '1px solid #1c2e19', background: 'transparent', color: '#a1a1aa', cursor: 'pointer' }}>
            {loading ? '...' : 'Refresh'}
          </button>
        </div>
      </div>

      {loading && (
        <p style={{ fontSize: '13px', color: '#10b981' }}>Analyzing devices with AI...</p>
      )}

      {error && (
        <div style={{ fontSize: '13px', color: '#f87171', padding: '.75rem', background: '#2e0a0a', borderRadius: '8px' }}>
          {error} <span onClick={fetchAnomalies} style={{ cursor: 'pointer', textDecoration: 'underline' }}>Retry</span>
        </div>
      )}

      {!loading && !error && anomalies.length === 0 && (
        <p style={{ fontSize: '13px', color: '#10b981' }}>No anomalies detected right now.</p>
      )}

      {anomalies.map((a, i) => (
        <div key={i} onClick={() => setOpen(open === i ? null : i)}
          style={{
            padding: '.75rem', borderRadius: '8px',
            border: `1px solid ${open === i ? '#10b981' : '#1c2e19'}`,
            marginBottom: '8px', cursor: 'pointer', transition: 'border-color .15s',
            background: open === i ? 'rgba(16,185,129,0.05)' : 'transparent'
          }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: '500', fontSize: '13px', color: '#fafafa' }}>{a.device_name}</span>
            <span style={{ fontSize: '11px', background: '#2e0a0a', color: '#f87171', padding: '2px 7px', borderRadius: '6px' }}>{a.status}</span>
          </div>
          <div style={{ fontSize: '11px', color: '#a1a1aa', marginTop: '3px' }}>
            {a.watts}W · {Number(a.co2_kg).toFixed(4)} kg CO₂/hr
          </div>
          <div style={{ fontSize: '11px', color: '#10b981', marginTop: '3px' }}>
            {open === i ? '▲ hide explanation' : '▼ click to explain'}
          </div>
          {open === i && (
            <div style={{
              marginTop: '10px', paddingTop: '10px',
              borderTop: '1px solid #1c2e19',
              fontSize: '12px', color: '#a1a1aa', lineHeight: 1.6
            }}>
              {a.explanation}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}