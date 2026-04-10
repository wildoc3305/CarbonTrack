export default function StatCards({ summary }) {
  const cards = [
    {
      label: 'CO₂ today',
      value: summary.co2_today,
      unit: 'kg',
      sub: 'India grid · 0.82 kg/kWh',
      valueColor: '#fafafa',
      accent: 'card-accent-green',
    },
    {
      label: 'CO₂ this week',
      value: summary.co2_week,
      unit: 'kg',
      sub: 'Projected from today',
      valueColor: '#fafafa',
      accent: 'card-accent-blue',
    },
    {
      label: 'Trees to offset',
      value: summary.trees_to_offset,
      unit: 'trees',
      sub: '21.77 kg CO₂ / tree / yr',
      valueColor: '#a1a1aa',
      accent: 'card-accent-green',
    },
    {
      label: 'Worst offender',
      value: summary.worst_device,
      unit: '',
      sub: `${summary.worst_watts}W · needs attention`,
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
          <div style={{ fontSize: '11px', color: '#a1a1aa', fontWeight: '400', opacity: 0.7 }}>{c.sub}</div>
        </div>
      ))}
    </div>
  )
}