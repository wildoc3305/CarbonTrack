export default function NeutralityProgress({ summary }) {
  if (!summary) return null

  const current = Number(summary.co2_today) || 0
  const trees = Number(summary.trees_to_offset) || 0
  const offset = trees * 21.77
  const progress = current > 0 ? Math.min(Math.round((offset / current) * 100), 100) : 0

  const color = progress >= 75 ? '#96be8c' : progress >= 40 ? '#f59e0b' : '#ef4444'

  return (
    <div style={{
      background: '#18181b',
      border: '1px solid rgba(16,185,129,0.3)',
      borderLeft: '3px solid #10b981',
      borderRadius: '12px', padding: '1rem 1.25rem',
      marginBottom: '1.25rem'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <div>
          <div style={{ fontSize: '13px', fontWeight: '600', color: '#96be8c' }}>Carbon Neutrality Progress</div>
          <div style={{ fontSize: '11px', color: '#a1a1aa', marginTop: '2px', opacity: 0.8 }}>
            {trees} trees offsetting {current} kg CO₂ today
          </div>
        </div>
        <div style={{ fontSize: '22px', fontWeight: '700', color: color }}>{progress}%</div>
      </div>

      <div style={{ background: '#0b0e14', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
        <div style={{
          height: '100%', borderRadius: '999px',
          background: `linear-gradient(90deg, ${color}, ${color}99)`,
          width: `${progress}%`,
          transition: 'width 1s ease'
        }}></div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '11px', color: '#10b981' }}>
        <span>0%</span>
        <span>Target: 100% neutral</span>
      </div>
    </div>
  )
}