import { useState, useEffect } from 'react'
import axios from 'axios'
import { ComposedChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { useInterval } from '../hooks/useInterval'

const API = 'http://localhost:8005'

export default function ForecastChart({ mode }) {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [backtest, setBacktest] = useState(null)
  const [backtestLoading, setBacktestLoading] = useState(false)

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

  useEffect(() => {
    if (mode !== 'dataset') {
      setBacktest(null)
      return
    }
    setBacktestLoading(true)
    axios.get(`${API}/api/forecast/backtest`)
      .then(r => setBacktest(r.data))
      .catch(() => setBacktest({ error: 'Could not load backtest' }))
      .finally(() => setBacktestLoading(false))
  }, [mode])

  useInterval(() => {
    if (mode === 'live') fetchData()
  }, mode === 'live' ? 15000 : null)

  useInterval(() => {
    if (mode === 'dataset') fetchData()
  }, mode === 'dataset' ? 60000 : null)

  const isLive = mode === 'live'
  const unit = isLive ? 'kg CO₂/hr' : 'kg CO₂'

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null
    return (
      <div style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: '8px', padding: '10px 14px' }}>
        <div style={{ fontSize: '11px', color: '#10b981', marginBottom: '6px' }}>
          {isLive ? `${label} (live)` : label}
        </div>
        {payload.map((p, i) => p.value != null && (
          <div key={i} style={{ fontSize: '12px', color: p.color }}>
            {p.name}: <strong>{p.value} {unit}</strong>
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
          <div className="section-title">
            {isLive ? 'Live Telemetry & Prediction' : '7-Day CO₂ Forecast'}
          </div>
          <div style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '2px', opacity: 0.7 }}>
            {isLive
              ? 'Real-time emission rate (kg CO₂/hr) · Random Forest 45-sec prediction'
              : '7-Day ML prediction on historical dataset · daily totals (kg CO₂)'}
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
              {isLive ? 'Live (kg CO₂/hr)' : 'Actual (daily kg CO₂)'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#a1a1aa' }}>
              <span style={{ width: '16px', height: '2px', background: '#e8c96a', display: 'inline-block', borderRadius: '2px', borderTop: '2px dashed #e8c96a' }}></span>
              {isLive ? 'Predicted Rate (RF model)' : '7-Day Forecast'}
            </div>
          </div>

          {!isLive && (
            <div style={{
              marginBottom: '1rem',
              padding: '12px 14px',
              borderRadius: '8px',
              border: '1px solid #27272a',
              background: 'rgba(24,24,27,0.6)',
              fontSize: '12px',
              color: '#a1a1aa',
            }}>
              <div style={{ fontWeight: 600, color: '#96be8c', marginBottom: '8px', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                7-day backtest (last week in CSV)
              </div>
              {backtestLoading && <div style={{ color: '#71717a' }}>Computing holdout metrics…</div>}
              {!backtestLoading && backtest?.error && (
                <div style={{ color: '#f59e0b' }}>{backtest.error}</div>
              )}
              {!backtestLoading && backtest && !backtest.error && backtest.metrics && (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 20px', marginBottom: '10px' }}>
                    <span>MAE <strong style={{ color: '#fafafa' }}>{backtest.metrics.mae_kg}</strong> kg</span>
                    <span>RMSE <strong style={{ color: '#fafafa' }}>{backtest.metrics.rmse_kg}</strong> kg</span>
                    {backtest.metrics.mape_percent != null && (
                      <span>MAPE <strong style={{ color: '#fafafa' }}>{backtest.metrics.mape_percent}%</strong></span>
                    )}
                    {backtest.metrics.r2_daily != null && (
                      <span>R² (daily) <strong style={{ color: '#fafafa' }}>{backtest.metrics.r2_daily}</strong></span>
                    )}
                  </div>
                  <div style={{ fontSize: '11px', color: '#71717a', marginBottom: '8px' }}>
                    Holdout {backtest.holdout_start} → {backtest.holdout_end}. Model trained only on data before that week.
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                      <thead>
                        <tr style={{ color: '#71717a', textAlign: 'left' }}>
                          <th style={{ padding: '4px 8px 4px 0' }}>Date</th>
                          <th style={{ padding: '4px 8px' }}>Actual kg</th>
                          <th style={{ padding: '4px 8px' }}>Predicted kg</th>
                          <th style={{ padding: '4px 8px' }}>Error kg</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(backtest.per_day || []).map((row) => (
                          <tr key={row.date} style={{ borderTop: '1px solid #27272a' }}>
                            <td style={{ padding: '6px 8px 6px 0', color: '#d4d4d8' }}>{row.date.slice(5)}</td>
                            <td style={{ padding: '6px 8px' }}>{row.actual_kg}</td>
                            <td style={{ padding: '6px 8px' }}>{row.predicted_kg}</td>
                            <td style={{ padding: '6px 8px', color: row.error_kg > 0 ? '#fbbf24' : '#86efac' }}>{row.error_kg > 0 ? '+' : ''}{row.error_kg}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          <ResponsiveContainer width="100%" height={240}>
            <ComposedChart data={data}>
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#8a9e88' }}
                tickFormatter={v => isLive ? v : v.slice(5)}
                label={isLive ? { value: 'Time (HH:MM:SS)', position: 'insideBottomRight', offset: -5, fontSize: 10, fill: '#52525b' } : undefined} />
              <YAxis tick={{ fontSize: 10, fill: '#8a9e88' }} unit={isLive ? ' kg/hr' : ' kg'} width={65}
                domain={['auto', 'auto']} />
              <Tooltip content={<CustomTooltip />} />
              {splitDate && (
                <ReferenceLine x={splitDate} stroke="#3a5235" strokeDasharray="4 4"
                  label={{ value: isLive ? 'Prediction Horizon' : 'Forecast Start', position: 'top', fill: '#10b981', fontSize: 11 }} />
              )}
              <Line
                type="monotone" dataKey="co2_kg"
                name={isLive ? 'Live (kg CO₂/hr)' : 'Actual (daily kg CO₂)'}
                stroke="#fafafa" strokeWidth={2} dot={{ r: isLive ? 0 : 3, fill: '#fafafa' }}
                connectNulls={true} isAnimationActive={!isLive}
              />
              <Line
                type="monotone" dataKey="forecast_co2"
                name={isLive ? 'Predicted Rate (RF model)' : '7-Day Forecast'}
                stroke="#e8c96a" strokeWidth={2} strokeDasharray="6 3"
                dot={{ r: isLive ? 0 : 3, fill: '#e8c96a' }} connectNulls={true}
                isAnimationActive={!isLive}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </>
      )}
    </div>
  )
}