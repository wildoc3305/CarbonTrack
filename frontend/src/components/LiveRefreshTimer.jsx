import { useState, useEffect } from 'react'

export default function LiveRefreshTimer({ dataVersion }) {
  const [progress, setProgress] = useState(100)
  const DURATION_MS = 15000 // 15 seconds
  const UPDATE_INTERVAL_MS = 100 // Smooth animation interval

  useEffect(() => {
    // Reset progress to 100% whenever new data arrives (dataVersion changes)
    setProgress(100)

    const startTime = Date.now()
    
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime
      const remaining = Math.max(0, DURATION_MS - elapsed)
      const percent = (remaining / DURATION_MS) * 100
      
      setProgress(percent)
    }, UPDATE_INTERVAL_MS)

    return () => clearInterval(interval)
  }, [dataVersion])

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      background: 'rgba(16,185,129,0.1)',
      border: '1px solid rgba(16,185,129,0.3)',
      padding: '4px 10px',
      borderRadius: '6px'
    }}>
      <span style={{ fontSize: '10px', color: '#8a9e88', fontWeight: 'bold', letterSpacing: '0.05em' }}>NEXT SYNC:</span>
      <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#fafafa', fontFamily: 'monospace', width: '32px', textAlign: 'right' }}>
        {(progress / 100 * 15).toFixed(1)}s
      </span>
    </div>
  )
}
