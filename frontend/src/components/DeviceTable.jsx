export default function DeviceTable({ devices }) {
  const sorted = [...devices].sort((a, b) => b.co2_kg - a.co2_kg)
  const max = sorted[0]?.co2_kg || 1

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <div>
          <div className="section-title">Device Breakdown</div>
          <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px', opacity: 0.7 }}>Sorted by CO₂ output</div>
        </div>
        <div style={{ fontSize: '12px', color: '#96be8c' }}>{devices.length} servers monitored</div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #1c2e19' }}>
            {['Device', 'Power', 'CO₂/hr', 'CO₂ bar', 'Status'].map(h => (
              <th key={h} style={{ textAlign: 'left', padding: '0 0 10px', fontSize: '11px', fontWeight: '600', color: '#a1a1aa', letterSpacing: '.05em', textTransform: 'uppercase' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((d, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #111a0f' }}>
              <td style={{ padding: '12px 0' }}>
                <div style={{ fontWeight: '600', color: '#fafafa', fontSize: '13px' }}>{d.device_name}</div>
                <div style={{ fontSize: '11px', color: '#10b981', marginTop: '2px' }}>{d.timestamp?.slice(0, 10)}</div>
              </td>
              <td style={{ padding: '12px 0', fontSize: '13px', color: '#a1a1aa' }}>{d.watts}W</td>
              <td style={{ padding: '12px 0' }}>
                <span style={{ fontSize: '13px', fontWeight: '600', color: '#fafafa' }}>{d.co2_kg}</span>
                <span style={{ fontSize: '11px', color: '#10b981', marginLeft: '3px' }}>kg</span>
              </td>
              <td style={{ padding: '12px 0', width: '30%' }}>
                <div style={{ background: '#0b0e14', borderRadius: '4px', height: '6px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: '4px',
                    width: `${(d.co2_kg / max) * 100}%`,
                    background: d.status === 'critical' ? '#ef4444' : d.status === 'high' ? '#f59e0b' : '#10b981',
                    transition: 'width 0.5s ease'
                  }}></div>
                </div>
              </td>
              <td style={{ padding: '12px 0' }}>
                <span className={`badge-${d.status}`}>{d.status}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}