import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'

const COLORS = ['#fafafa', '#a1a1aa', '#96be8c', '#10b981', '#4a7a48', '#e8c96a', '#f5b041', '#e74c3c', '#7ec4e0', '#3498db']

export default function ServerPieChart({ devices }) {
  if (!devices.length) return null

  const data = devices.map(d => ({
    name: d.device_name,
    value: parseFloat(d.co2_kg)
  }))

  const total = data.reduce((s, d) => s + d.value, 0)

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null
    const d = payload[0]
    return (
      <div style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: '8px', padding: '10px 14px' }}>
        <div style={{ fontSize: '13px', fontWeight: '600', color: d.payload.fill, marginBottom: '4px' }}>{d.name}</div>
        <div style={{ fontSize: '12px', color: '#a1a1aa' }}>{d.value} kg CO₂/hr</div>
        <div style={{ fontSize: '12px', color: '#10b981' }}>{((d.value / total) * 100).toFixed(1)}% of total</div>
      </div>
    )
  }

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div>
          <div className="section-title">CO₂ by server</div>
          <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px', opacity: 0.7 }}>Emissions breakdown per device</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
        <ResponsiveContainer width={160} height={160}>
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={45} outerRadius={70}
              paddingAngle={3} dataKey="value">
              {data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>

        <div style={{ flex: 1, maxHeight: '200px', overflowY: 'auto', paddingRight: '10px' }}>
          {data.map((d, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: COLORS[i % COLORS.length], display: 'inline-block', flexShrink: 0 }}></span>
                <span style={{ fontSize: '12px', color: '#a1a1aa' }}>{d.name}</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '12px', fontWeight: '600', color: '#fafafa' }}>{d.value.toFixed(4)} kg/hr</div>
                <div style={{ fontSize: '10px', color: '#10b981' }}>{((d.value / total) * 100).toFixed(1)}%</div>
              </div>
            </div>
          ))}
          <div style={{ borderTop: '1px solid #27272a', paddingTop: '8px', marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '12px', color: '#a1a1aa' }}>Total</span>
            <span style={{ fontSize: '13px', fontWeight: '700', color: '#fafafa' }}>{total.toFixed(4)} kg/hr</span>
          </div>
        </div>
      </div>
    </div>
  )
}