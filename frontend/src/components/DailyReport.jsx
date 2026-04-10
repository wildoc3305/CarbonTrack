import { useState, useEffect } from 'react'
import axios from 'axios'

const API = 'http://localhost:8005'

export default function DailyReport({ mode }) {
  const [report, setReport] = useState('')
  const [loading, setLoading] = useState(false)

  // Clear report when switching between live/historical modes
  useEffect(() => {
    setReport('')
  }, [mode])

  const generate = async () => {
    setLoading(true)
    setReport('')
    try {
      const res = await axios.get(`${API}/api/ai/report?mode=${mode}`)
      setReport(res.data.report)
    } catch {
      setReport('Error generating report. Please try again.')
    }
    setLoading(false)
  }

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <span style={{ fontSize: '14px', fontWeight: '500', color: '#fafafa' }}>Auto-generated daily report</span>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', background: 'rgba(16,185,129,0.15)', color: '#96be8c', padding: '2px 8px', borderRadius: '6px', border: '1px solid rgba(16,185,129,0.25)' }}>AI</span>
          <button onClick={generate}
            style={{ fontSize: '12px', padding: '5px 14px', borderRadius: '8px', border: '1px solid #10b981', background: 'rgba(16,185,129,0.12)', color: '#96be8c', cursor: 'pointer', fontWeight: '500' }}>
            {loading ? 'Generating...' : report ? 'Regenerate' : 'Generate Report'}
          </button>
        </div>
      </div>

      {!report && !loading && (
        <div style={{ textAlign: 'center', padding: '2rem', color: '#10b981', fontSize: '13px' }}>
          Click "Generate Report" to get an AI summary of today's carbon usage
        </div>
      )}

      {loading && (
        <div style={{ padding: '1rem', color: '#10b981', fontSize: '13px' }}>
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            {[0,1,2].map(i => (
              <span key={i} style={{
                width: '6px', height: '6px', borderRadius: '50%', background: '#96be8c',
                animation: 'bounce 0.9s ease-in-out infinite',
                animationDelay: `${i * 0.15}s`, display: 'inline-block'
              }}></span>
            ))}
            <span style={{ marginLeft: '8px' }}>AI is writing your report...</span>
          </div>
        </div>
      )}

      {report && (
        <div style={{ background: '#0c120b', borderRadius: '8px', padding: '1rem', fontSize: '13px', color: '#a1a1aa', lineHeight: 1.9, whiteSpace: 'pre-wrap', border: '1px solid #1c2e19' }}>
          {report}
        </div>
      )}

      <style>{`@keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-6px)} }`}</style>
    </div>
  )
}