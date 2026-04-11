import { useState, useEffect } from 'react'

const API = 'http://localhost:8005'

const CATEGORY_COLORS = {
  'High-carbon':      { bg: '#2e1515', border: '#c0392b', text: '#f87171', dot: '#ef4444' },
  'Medium-carbon':    { bg: '#2a1f0a', border: '#b45309', text: '#fbbf24', dot: '#f59e0b' },
  'Low-carbon':       { bg: '#0d2318', border: '#16a34a', text: '#4ade80', dot: '#22c55e' },
  'Very low-carbon':  { bg: '#0a1f2e', border: '#0891b2', text: '#38bdf8', dot: '#06b6d4' },
}

export default function RegionBadge() {
  const [region, setRegion] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchRegion = async () => {
    try {
      const res = await fetch(`${API}/api/region`)
      if (res.ok) {
        const data = await res.json()
        setRegion(data)
      }
    } catch (e) {
      console.warn('[RegionBadge] Could not fetch region:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRegion()
    const interval = setInterval(fetchRegion, 10000)
    return () => clearInterval(interval)
  }, [])

  if (loading || !region) return null

  const colors = CATEGORY_COLORS[region.category] || CATEGORY_COLORS['Medium-carbon']
  const eff = region.effective_factor_kg_per_kwh ?? region.factor
  const tip = [
    `${eff} kg CO₂/kWh used for CO₂ math`,
    region.effective_note,
    region.source ? `Catalog: ${region.factor} — ${region.source}` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div
      id="region-badge"
      title={tip}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 14px',
        borderRadius: '20px',
        background: colors.bg,
        border: `1px solid ${colors.border}`,
        fontSize: '12px',
        fontWeight: '600',
        color: colors.text,
        whiteSpace: 'nowrap',
        transition: 'all 0.3s ease',
        cursor: 'default',
      }}
    >
      {/* Pulsing dot */}
      <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
        <span style={{
          width: '7px',
          height: '7px',
          borderRadius: '50%',
          background: colors.dot,
          display: 'inline-block',
        }} />
        <span style={{
          position: 'absolute',
          width: '7px',
          height: '7px',
          borderRadius: '50%',
          background: colors.dot,
          opacity: 0.4,
          animation: 'region-pulse 2s ease-out infinite',
        }} />
      </span>

      {/* Globe icon */}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>

      <span>{region.name}</span>
      <span style={{ opacity: 0.65, fontWeight: 400 }}>·</span>
      <span>{eff} kg CO₂/kWh</span>
      <span style={{
        marginLeft: '2px',
        padding: '1px 6px',
        borderRadius: '10px',
        background: colors.border + '33',
        fontSize: '10px',
        fontWeight: '500',
        color: colors.text,
        opacity: 0.85,
      }}>{region.category}</span>

      <style>{`
        @keyframes region-pulse {
          0%   { transform: scale(1);   opacity: 0.4; }
          70%  { transform: scale(2.2); opacity: 0; }
          100% { transform: scale(2.2); opacity: 0; }
        }
      `}</style>
    </div>
  )
}
