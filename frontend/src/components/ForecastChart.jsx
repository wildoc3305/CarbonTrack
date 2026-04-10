import { useState, useEffect } from 'react'
import axios from 'axios'
import { ComposedChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { useInterval } from '../hooks/useInterval'

const API = 'http://localhost:8005'

export default function ForecastChart({ mode }) {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchData = () => {
    if (data.length === 0) setLoading(true)
    const endpoint = mode === 'live' ? `${API}/api/live/forecast` : `${API}/api/forecast`
    axios.get(endpoint)
      .then(r => setData(r.data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    setData([])
    fetchData()
  }, [mode])

  useInterval(() => {
    if (mode === 'live') fetchData()
  }, mode === 'live' ? 15000 : null)

  useInterval(() => {
    if (mode === 'dataset') fetchData()
  }, mode === 'dataset' ? 60000 : null)

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null
    return (
      <div style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: '8px', padding: '10px 14px' }}>
        <div style={{ fontSize: '11px', color: '#10b981', marginBottom: '6px' }}>{label}</div>
        {payload.map((p, i) => p.value != null && (
          <div key={i} style={{ fontSize: '12px', color: p.color }}>
            {p.name}: <strong>{p.value} kg CO₂</strong>
          </div>
        ))}
      </div>
    )
  }

  const splitDate = data.find(d => d.type === 'forecast')?.date

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
        <div>
          <div className="section-title">CO₂ Forecast</div>
          <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px', opacity: 0.7 }}>
            {mode === 'dataset' ? '7-Day ML prediction on historical dataset' : 'Real-time 1-min ML prediction on live data'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <div style={{
            fontSize: '11px', fontWeight: '600', padding: '3px 10px',
            borderRadius: '6px', background: 'rgba(16,185,129,0.12)',
            color: '#96be8c', border: '1px solid rgba(16,185,129,0.25)',
            display: 'flex', alignItems: 'center'
          }}>
            scikit-learn
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ color: '#10b981', fontSize: '13px', padding: '40px 0', textAlign: 'center' }}>Running ML model...</div>
      ) : data.length === 0 ? (
        <div style={{ color: '#10b981', fontSize: '13px', padding: '40px 0', textAlign: 'center' }}>Waiting for real-time data buffer...</div>
      ) : (
        <>
            <div style={{ display: 'flex', gap: '16px', marginBottom: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#a1a1aa' }}>
              <span style={{ width: '16px', height: '2px', background: '#fafafa', display: 'inline-block', borderRadius: '2px' }}></span>
              Actual
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#a1a1aa' }}>
              <span style={{ width: '16px', height: '2px', background: '#e8c96a', display: 'inline-block', borderRadius: '2px', borderTop: '2px dashed #e8c96a' }}></span>
              Forecast
            </div>
          </div>

          <ResponsiveContainer width="100%" height={240}>
            <ComposedChart data={data}>
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8a9e88' }}
                tickFormatter={v => mode === 'dataset' ? v.slice(5) : v} />
              <YAxis tick={{ fontSize: 10, fill: '#8a9e88' }} unit=" kg" width={55}
                domain={['auto', 'auto']} />
              <Tooltip content={<CustomTooltip />} />
              {splitDate && (
                <ReferenceLine x={splitDate} stroke="#3a5235" strokeDasharray="4 4"
                  label={{ value: 'Forecast', position: 'top', fill: '#10b981', fontSize: 11 }} />
              )}
              <Line
                type="monotone" dataKey="co2_kg" name="Actual"
                stroke="#fafafa" strokeWidth={2} dot={{ r: mode === 'live' ? 0 : 3, fill: '#fafafa' }}
                connectNulls={true} isAnimationActive={mode === 'dataset'}
              />
              <Line
                type="monotone" dataKey="forecast_co2" name="Forecast"
                stroke="#e8c96a" strokeWidth={2} strokeDasharray="6 3"
                dot={{ r: mode === 'live' ? 0 : 3, fill: '#e8c96a' }} connectNulls={true}
                isAnimationActive={mode === 'dataset'}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </>
      )}
    </div>
  )
}