import { useState, useEffect } from 'react'
import axios from 'axios'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'

const API = 'http://localhost:8005'
const COLORS = { S1: '#fafafa', S2: '#96be8c', S3: '#10b981' }

export default function Emissions() {
  const [daily, setDaily] = useState([])
  const [history, setHistory] = useState([])
  const [hours, setHours] = useState(24)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      axios.get(`${API}/api/daily`),
      axios.get(`${API}/api/history?hours=${hours}`)
    ]).then(([d, h]) => {
      setDaily(d.data)
      const grouped = {}
      h.data.forEach(r => {
        if (!grouped[r.timestamp]) grouped[r.timestamp] = { time: r.timestamp.slice(11, 16) }
        grouped[r.timestamp][r.device_name] = r.watts
      })
      setHistory(Object.values(grouped).slice(0, 50))
    }).finally(() => setLoading(false))
  }, [hours])

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null
    return (
      <div style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: '8px', padding: '10px 14px' }}>
        <div style={{ fontSize: '11px', color: '#a1a1aa', marginBottom: '6px' }}>{label}</div>
        {payload.map((p, i) => (
          <div key={i} style={{ fontSize: '12px', color: p.color, display: 'flex', gap: '12px', justifyContent: 'space-between' }}>
            <span>{p.dataKey}</span><span style={{ fontWeight: '600' }}>{p.value}W</span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="page-enter">
      <div className="page-title">Emissions Tracker</div>
      <div className="page-sub">Historical carbon emissions from your real dataset — November 2025</div>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <div className="section-title">Daily CO₂ Emissions</div>
            <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px', opacity: 0.7 }}>Total kg CO₂ per day across all servers</div>
          </div>
        </div>
        {loading ? <div style={{ color: '#10b981', fontSize: '13px' }}>Loading data...</div> : (
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={daily}>
              <defs>
                <linearGradient id="co2grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#10b981' }} interval={4} />
              <YAxis tick={{ fontSize: 10, fill: '#10b981' }} unit=" kg" width={55} />
              <Tooltip contentStyle={{ background: '#243119', border: '1px solid #2e4228', borderRadius: '8px', fontSize: '12px', color: '#fafafa' }} />
              <Area type="monotone" dataKey="co2_kg" stroke="#96be8c" strokeWidth={2} fill="url(#co2grad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <div className="section-title">Power Usage by Server</div>
            <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px', opacity: 0.7 }}>Watts per server over selected period</div>
          </div>
          <select value={hours} onChange={e => setHours(Number(e.target.value))}
            style={{ background: '#18181b', border: '1px solid #27272a', color: '#fafafa', borderRadius: '6px', padding: '5px 10px', fontSize: '12px' }}>
            <option value={6}>Last 6 hours</option>
            <option value={24}>Last 24 hours</option>
            <option value={48}>Last 48 hours</option>
            <option value={168}>Last 7 days</option>
          </select>
        </div>
        <div style={{ display: 'flex', gap: '16px', marginBottom: '1rem', flexWrap: 'wrap' }}>
          {Object.entries(COLORS).map(([k, v]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#a1a1aa' }}>
              <span style={{ width: '10px', height: '3px', background: v, display: 'inline-block', borderRadius: '2px' }}></span>{k}
            </div>
          ))}
        </div>
        {loading ? <div style={{ color: '#10b981', fontSize: '13px' }}>Loading...</div> : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={history}>
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#10b981' }} interval={5} />
              <YAxis tick={{ fontSize: 10, fill: '#10b981' }} unit="W" width={45} />
              <Tooltip content={<CustomTooltip />} />
              {Object.entries(COLORS).map(([k, v]) => (
                <Line key={k} type="monotone" dataKey={k} stroke={v} strokeWidth={1.5} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}