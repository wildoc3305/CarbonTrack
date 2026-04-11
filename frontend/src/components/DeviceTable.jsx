export default function DeviceTable({ devices }) {
  const rows = devices.map((d) => ({
    ...d,
    co2: Number(d.co2_kg),
    wattsN: Number(d.watts),
  }))
  const sorted = [...rows].sort(
    (a, b) => (Number.isFinite(b.wattsN) ? b.wattsN : 0) - (Number.isFinite(a.wattsN) ? a.wattsN : 0)
  )
  const totalWatts = sorted.reduce((s, d) => s + (Number.isFinite(d.wattsN) ? d.wattsN : 0), 0)

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <div>
          <div className="section-title">Device Breakdown</div>
          <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px', opacity: 0.7 }}>Sorted by power · bar = share of fleet draw</div>
        </div>
        <div style={{ fontSize: '12px', color: '#96be8c' }}>{devices.length} servers monitored</div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #1c2e19' }}>
            {['Device', 'Power', 'CO₂/hr', 'Fleet power %', 'Status'].map(h => (
              <th key={h} style={{ textAlign: 'left', padding: '0 0 10px', fontSize: '11px', fontWeight: '600', color: '#a1a1aa', letterSpacing: '.05em', textTransform: 'uppercase' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((d, i) => {
            const co2 = Number.isFinite(d.co2) ? d.co2 : 0
            const w = Number.isFinite(d.wattsN) ? d.wattsN : 0
            const pctFleet = totalWatts > 0 ? (w / totalWatts) * 100 : 0
            const barW = Math.min(100, Math.max(0, pctFleet))
            return (
            <tr key={i} style={{ borderBottom: '1px solid #111a0f' }}>
              <td style={{ padding: '12px 0' }}>
                <div style={{ fontWeight: '600', color: '#fafafa', fontSize: '13px' }}>{d.device_name}</div>
                <div style={{ fontSize: '11px', color: '#10b981', marginTop: '2px' }}>{d.timestamp?.slice(0, 10)}</div>
              </td>
              <td style={{ padding: '12px 0', fontSize: '13px', color: '#a1a1aa' }}>{Number.isFinite(d.wattsN) ? d.wattsN : d.watts}W</td>
              <td style={{ padding: '12px 0' }}>
                <span style={{ fontSize: '13px', fontWeight: '600', color: '#fafafa' }}>{co2.toFixed(4)}</span>
                <span style={{ fontSize: '11px', color: '#10b981', marginLeft: '3px' }}>kg/hr</span>
              </td>
              <td style={{ padding: '12px 0', width: '30%' }}>
                <div style={{ background: '#0b0e14', borderRadius: '4px', height: '6px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: '4px',
                    width: `${barW}%`,
                    background: d.status === 'critical' ? '#ef4444' : d.status === 'high' ? '#f59e0b' : '#10b981',
                    transition: 'width 0.5s ease'
                  }}></div>
                </div>
                <div style={{ fontSize: '10px', color: '#71717a', marginTop: '4px' }}>{pctFleet.toFixed(1)}% of fleet power</div>
              </td>
              <td style={{ padding: '12px 0' }}>
                <span className={`badge-${d.status}`}>{d.status}</span>
              </td>
            </tr>
          )})}
        </tbody>
      </table>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #27272a', fontSize: '12px', color: '#a1a1aa' }}>
        <span>Fleet power (this snapshot)</span>
        <span style={{ fontWeight: '700', color: '#fafafa' }}>{totalWatts.toFixed(1)} W</span>
      </div>
    </div>
  )
}