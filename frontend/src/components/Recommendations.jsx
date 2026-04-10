import { useState, useEffect } from 'react'
import axios from 'axios'

const API = 'http://localhost:8005'

export default function Recommendations({ mode }) {
  const [recs, setRecs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    axios.get(`${API}/api/ai/recommendations?mode=${mode}`)
      .then(r => setRecs(r.data.recommendations || []))
      .finally(() => setLoading(false))
  }, [mode])

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <span style={{ fontSize: '14px', fontWeight: '500', color: '#fafafa' }}>Smart recommendations</span>
        <span style={{ fontSize: '11px', background: 'rgba(16,185,129,0.15)', color: '#96be8c', padding: '2px 8px', borderRadius: '6px', border: '1px solid rgba(16,185,129,0.25)' }}>AI</span>
      </div>
      {loading && <p style={{ fontSize: '13px', color: '#10b981' }}>Generating recommendations...</p>}
      {recs.map((r, i) => (
        <div key={i} style={{ padding: '.75rem', background: '#0b0e14', borderRadius: '8px', marginBottom: '8px', border: '1px solid #27272a' }}>
          <div style={{ fontSize: '13px', fontWeight: '500', color: '#fafafa', marginBottom: '4px' }}>{r.title}</div>
          <div style={{ fontSize: '12px', color: '#a1a1aa', lineHeight: 1.6, marginBottom: '6px' }}>{r.detail}</div>
          <div style={{ fontSize: '11px', fontWeight: '600', color: '#96be8c' }}>{r.saving}</div>
        </div>
      ))}
    </div>
  )
}