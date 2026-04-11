import { useState, useEffect, useCallback } from 'react'

const API = 'http://localhost:8005'

const CATEGORY_COLORS = {
  'High-carbon':      '#f87171',
  'Medium-carbon':    '#fbbf24',
  'Low-carbon':       '#4ade80',
  'Very low-carbon':  '#38bdf8',
}

export default function StatCards({ summary }) {
  const [region, setRegion] = useState(null)

  const fetchRegion = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/region`)
      if (res.ok) setRegion(await res.json())
    } catch (e) {
      console.warn('[StatCards] Could not fetch region:', e)
    }
  }, [])

  useEffect(() => {
    fetchRegion()
    // Re-poll every 10 s so the card updates when the user changes region via the uploader
    const id = setInterval(fetchRegion, 10000)
    return () => clearInterval(id)
  }, [fetchRegion])

  // Prefer summary: same factor as device co2_kg; /api/region can differ when live CO₂ signal overrides preset
  const regionLabel = region
    ? `${region.name} grid · ${region.factor} kg CO₂/kWh`
    : 'Loading region…'
  const co2TodaySub =
    summary?.emission_factor_kg_per_kwh != null
      ? [
          summary.region_name ?? region?.name ?? 'Grid',
          `${summary.emission_factor_kg_per_kwh} kg CO₂/kWh`,
          summary.emission_factor_note,
        ]
          .filter(Boolean)
          .join(' · ')
      : regionLabel

  const factorColor = region
    ? (CATEGORY_COLORS[region.category] || '#10b981')
    : '#10b981'

  // Number of devices / servers in the dataset (derived from summary if available)
  const serverCount = summary?.server_count ?? null

  const cards = [
    {
      label: 'CO₂ today',
      value: summary?.co2_today ?? '—',
      unit: summary?.co2_today != null ? 'kg' : '',
      sub: co2TodaySub,
      subColor: factorColor,
      valueColor: '#fafafa',
      accent: 'card-accent-green',
    },
    {
      label: 'CO₂ this week',
      value: summary?.co2_week ?? '—',
      unit: summary?.co2_week != null ? 'kg' : '',
      sub: serverCount != null
        ? `Projected · ${serverCount} server${serverCount !== 1 ? 's' : ''} tracked`
        : 'Projected from today',
      subColor: '#a1a1aa',
      valueColor: '#fafafa',
      accent: 'card-accent-blue',
    },
    {
      label: 'Trees to offset',
      value: summary?.trees_to_offset ?? '—',
      unit: summary?.trees_to_offset != null ? 'trees' : '',
      sub: '21.77 kg CO₂ / tree / yr',
      subColor: '#a1a1aa',
      valueColor: '#a1a1aa',
      accent: 'card-accent-green',
    },
    {
      label: 'Worst offender',
      value: summary?.worst_device ?? '—',
      unit: '',
      sub:
        summary?.worst_co2_kg_per_hr != null
          ? `${Number(summary.worst_co2_kg_per_hr).toFixed(4)} kg CO₂/hr${summary.worst_watts != null ? ` · ${summary.worst_watts} W` : ''} · highest emitter`
          : summary?.worst_watts != null
            ? `${summary.worst_watts}W · needs attention`
            : 'No data',
      subColor: '#f87171',
      valueColor: '#f87171',
      accent: 'card-accent-red',
    },
  ]

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '10px', marginBottom: '1.25rem' }}>
      {cards.map((c, i) => (
        <div key={i} className={`${c.accent} fade-up`} style={{ animationDelay: `${i * 0.07}s` }}>
          <div className="label" style={{ marginBottom: '10px' }}>{c.label}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', marginBottom: '6px' }}>
            <span style={{ fontSize: '30px', fontWeight: '800', color: c.valueColor, lineHeight: 1, letterSpacing: '-.03em' }}>
              {c.value}
            </span>
            {c.unit && (
              <span style={{ fontSize: '12px', color: '#10b981', fontWeight: '500' }}>{c.unit}</span>
            )}
          </div>
          <div style={{ fontSize: '11px', color: c.subColor, fontWeight: '400', opacity: 0.85, transition: 'color 0.4s ease' }}>
            {c.sub}
          </div>
        </div>
      ))}
    </div>
  )
}