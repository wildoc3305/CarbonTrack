import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const COLORS = ['#96be8c', '#10b981', '#a1a1aa', '#fafafa', '#4a7a48', '#7aab76', '#243119']

const PowerTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const w = p.watts
  const c = Number(p.co2)
  return (
    <div style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: '8px', fontSize: '11px', padding: '8px 12px' }}>
      <div style={{ color: '#fafafa', fontWeight: '600', marginBottom: '4px' }}>{p.name}</div>
      <div style={{ color: '#a1a1aa' }}>{w} W</div>
      <div style={{ color: '#10b981' }}>{Number.isFinite(c) ? `${c.toFixed(4)} kg CO₂/hr` : '—'}</div>
    </div>
  )
}

export default function PowerChart({ devices, mode = 'live' }) {
  const data = devices.map((d) => ({
    name: d.device_name,
    watts: d.watts,
    co2: d.co2_kg
  }))

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <span style={{ fontSize: '14px', fontWeight: '500', color: '#fafafa' }}>
          {mode === 'live' ? 'Live power usage' : 'Power usage (latest snapshot)'}
        </span>
        <span style={{ fontSize: '11px', color: '#10b981' }}>W per device · CO₂ in tooltip</span>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data}>
          <XAxis 
            dataKey="name" 
            interval={devices.length > 5 ? 0 : 'preserveStartEnd'} 
            angle={-45} 
            textAnchor="end" 
            tick={{ fontSize: 9, fill: '#8a9e88' }} 
            height={60} 
          />
          <YAxis tick={{ fontSize: 11, fill: '#8a9e88' }} unit="W" />
          <Tooltip content={<PowerTooltip />} />
          <Line 
            type="monotone" 
            dataKey="watts" 
            stroke="#10b981" 
            strokeWidth={3} 
            dot={{ fill: '#10b981', r: 3 }}
            activeDot={{ r: 5, stroke: '#fafafa', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}