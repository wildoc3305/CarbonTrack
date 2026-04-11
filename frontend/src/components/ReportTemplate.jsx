import React from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from 'recharts'

const LIGHT_COLORS = ['#065f46', '#059669', '#34d399', '#6ee7b7', '#10b981', '#047857']

/** Fixed chart sizes so html2canvas captures reliably (ResponsiveContainer often renders 0×0 off-screen). */
const CHART_W = 714
const LINE_H = 220
const PIE_H = 300

export default function ReportTemplate({ devices, summary }) {
  if (!summary) {
    return (
      <div style={{ width: '794px', padding: '40px', background: '#fff', color: '#111' }}>
        <p>No summary data available for this report.</p>
      </div>
    )
  }

  const avgWatts =
    devices.length > 0
      ? Math.round(devices.reduce((s, d) => s + (Number(d.watts) || 0), 0) / devices.length)
      : null

  const lineData = devices.map((d) => ({
    name: d.device_name,
    watts: d.watts,
  }))

  const pieData = devices.map((d) => ({
    name: d.device_name,
    value: Number(d.co2_kg) || 0,
  }))

  const pieTotal = pieData.reduce((s, d) => s + (Number(d.value) || 0), 0)

  return (
    <div
      id="report-template"
      style={{
        width: '794px',
        padding: '40px',
        background: '#ffffff',
        color: '#111111',
        fontFamily: 'Inter, system-ui, sans-serif',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ borderBottom: '2px solid #059669', paddingBottom: '20px', marginBottom: '30px' }}>
        <h1 style={{ fontSize: '28px', margin: '0 0 8px 0', color: '#065f46' }}>CarbonTrack Analysis Report</h1>
        <p style={{ margin: 0, color: '#666', fontSize: '14px' }}>
          Generated on {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}
        </p>
        {summary.region_name != null && (
          <p style={{ margin: '8px 0 0 0', color: '#444', fontSize: '13px' }}>
            Grid region: <strong>{summary.region_name}</strong>
            {summary.emission_factor_kg_per_kwh != null ? (
              <> · factor used for CO₂: <strong>{summary.emission_factor_kg_per_kwh}</strong> kg CO₂/kWh</>
            ) : summary.region_factor != null ? (
              <> · {summary.region_factor} kg CO₂/kWh (catalog)</>
            ) : null}
            {summary.emission_factor_note ? ` — ${summary.emission_factor_note}` : ''}
          </p>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '40px' }}>
        <div style={{ background: '#f0fdf4', padding: '15px', borderRadius: '8px', border: '1px solid #d1fae5' }}>
          <div style={{ fontSize: '12px', color: '#065f46', fontWeight: 'bold', marginBottom: '4px' }}>CO₂ TODAY (PROJ.)</div>
          <div style={{ fontSize: '20px', fontWeight: '800' }}>
            {summary.co2_today ?? '—'} <span style={{ fontSize: '12px' }}>kg</span>
          </div>
        </div>
        <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#475569', fontWeight: 'bold', marginBottom: '4px' }}>CO₂ THIS WEEK</div>
          <div style={{ fontSize: '20px', fontWeight: '800' }}>
            {summary.co2_week ?? '—'} <span style={{ fontSize: '12px' }}>kg</span>
          </div>
        </div>
        <div style={{ background: '#fdf2f2', padding: '15px', borderRadius: '8px', border: '1px solid #fee2e2' }}>
          <div style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 'bold', marginBottom: '4px' }}>TREES TO OFFSET</div>
          <div style={{ fontSize: '20px', fontWeight: '800' }}>
            {summary.trees_to_offset ?? '—'} <span style={{ fontSize: '12px' }}>trees</span>
          </div>
        </div>
        <div style={{ background: '#f0f9ff', padding: '15px', borderRadius: '8px', border: '1px solid #e0f2fe' }}>
          <div style={{ fontSize: '12px', color: '#0369a1', fontWeight: 'bold', marginBottom: '4px' }}>SERVERS</div>
          <div style={{ fontSize: '20px', fontWeight: '800' }}>{summary.server_count ?? devices.length}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '32px', fontSize: '13px' }}>
        <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <strong>Avg power</strong>
          <div style={{ fontSize: '18px', marginTop: '4px' }}>{avgWatts != null ? `${avgWatts} W` : '—'}</div>
        </div>
        <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <strong>Worst offender (highest CO₂)</strong>
          <div style={{ fontSize: '18px', marginTop: '4px' }}>
            {summary.worst_device ?? '—'}
            {summary.worst_co2_kg_per_hr != null
              ? ` · ${Number(summary.worst_co2_kg_per_hr).toFixed(4)} kg CO₂/hr`
              : ''}
            {summary.worst_watts != null ? ` · ${summary.worst_watts} W` : ''}
          </div>
        </div>
      </div>

      <div style={{ marginBottom: '40px' }}>
        <h3 style={{ fontSize: '16px', marginBottom: '15px', borderLeft: '4px solid #10b981', paddingLeft: '10px' }}>
          Power by server
        </h3>
        <div style={{ width: CHART_W, height: LINE_H }}>
          <LineChart width={CHART_W} height={LINE_H} data={lineData} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
            <XAxis dataKey="name" stroke="#333" tick={{ fontSize: 10 }} />
            <YAxis stroke="#333" tick={{ fontSize: 10 }} unit=" W" />
            <Tooltip />
            <Line type="monotone" dataKey="watts" stroke="#059669" strokeWidth={2} dot={{ fill: '#059669' }} isAnimationActive={false} />
          </LineChart>
        </div>
      </div>

      <div style={{ marginBottom: '24px' }}>
        <h3 style={{ fontSize: '16px', marginBottom: '15px', borderLeft: '4px solid #10b981', paddingLeft: '10px' }}>
          CO₂ share by server
        </h3>
        <div style={{ width: CHART_W, height: PIE_H }}>
          <PieChart
            width={CHART_W}
            height={PIE_H}
            margin={{ top: 12, right: 8, left: 8, bottom: 12 }}
          >
            <Pie
              data={pieData}
              cx={CHART_W * 0.36}
              cy={PIE_H / 2}
              outerRadius={92}
              innerRadius={0}
              dataKey="value"
              label={false}
              isAnimationActive={false}
            >
              {devices.map((_, index) => (
                <Cell key={`cell-${index}`} fill={LIGHT_COLORS[index % LIGHT_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => [`${Number(v).toFixed(4)} kg CO₂`, '']} />
            <Legend
              layout="vertical"
              align="right"
              verticalAlign="middle"
              wrapperStyle={{ width: 280, fontSize: 11, lineHeight: 1.45, paddingLeft: 8 }}
              formatter={(value, entry) => {
                const val = Number(entry?.payload?.value)
                const pct = pieTotal > 0 && !Number.isNaN(val) ? Math.round((val / pieTotal) * 100) : 0
                return `${value} · ${pct}% · ${Number.isNaN(val) ? '—' : `${val.toFixed(3)} kg`}`
              }}
            />
          </PieChart>
        </div>
      </div>

      <div style={{ marginTop: '24px', paddingTop: '24px', fontSize: '10px', color: '#999', textAlign: 'center', borderTop: '1px solid #efefef' }}>
        CarbonTrack · Dataset analysis snapshot · Confidential
      </div>
    </div>
  )
}
