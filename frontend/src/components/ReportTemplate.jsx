import React from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'

const LIGHT_COLORS = ['#065f46', '#059669', '#34d399', '#6ee7b7', '#10b981', '#047857']

export default function ReportTemplate({ devices, summary }) {
  if (!summary) return null

  return (
    <div id="report-template" style={{
      width: '794px', // A4 Width at 96 DPI
      padding: '40px',
      background: '#ffffff',
      color: '#111111',
      fontFamily: 'Inter, system-ui, sans-serif',
      boxSizing: 'border-box'
    }}>
      {/* Header */}
      <div style={{ borderBottom: '2px solid #059669', paddingBottom: '20px', marginBottom: '30px' }}>
        <h1 style={{ fontSize: '28px', margin: '0 0 8px 0', color: '#065f46' }}>CarbonTrack Analysis Report</h1>
        <p style={{ margin: 0, color: '#666', fontSize: '14px' }}>
          Generated on {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}
        </p>
      </div>

      {/* Summary Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '40px' }}>
        <div style={{ background: '#f0fdf4', padding: '15px', borderRadius: '8px', border: '1px solid #d1fae5' }}>
          <div style={{ fontSize: '12px', color: '#065f46', fontWeight: 'bold', marginBottom: '4px' }}>TOTAL CO₂</div>
          <div style={{ fontSize: '20px', fontWeight: '800' }}>{summary.total_co2} <span style={{fontSize: '12px'}}>kg</span></div>
        </div>
        <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#475569', fontWeight: 'bold', marginBottom: '4px' }}>AVG POWER</div>
          <div style={{ fontSize: '20px', fontWeight: '800' }}>{summary.avg_watts} <span style={{fontSize: '12px'}}>W</span></div>
        </div>
        <div style={{ background: '#fdf2f2', padding: '15px', borderRadius: '8px', border: '1px solid #fee2e2' }}>
          <div style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 'bold', marginBottom: '4px' }}>EFFICIENCY</div>
          <div style={{ fontSize: '20px', fontWeight: '800' }}>{(summary.avg_watts / summary.total_co2 || 0).toFixed(1)} <span style={{fontSize: '12px'}}>W/kg</span></div>
        </div>
        <div style={{ background: '#f0f9ff', padding: '15px', borderRadius: '8px', border: '1px solid #e0f2fe' }}>
          <div style={{ fontSize: '12px', color: '#0369a1', fontWeight: 'bold', marginBottom: '4px' }}>NODES</div>
          <div style={{ fontSize: '20px', fontWeight: '800' }}>{devices.length}</div>
        </div>
      </div>

      {/* Power Usage Chart */}
      <div style={{ marginBottom: '40px' }}>
        <h3 style={{ fontSize: '16px', marginBottom: '15px', borderLeft: '4px solid #10b981', paddingLeft: '10px' }}>Power Infrastructure Distribution</h3>
        <div style={{ height: '250px', width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={devices.map(d => ({ name: d.device_name, watts: d.watts }))}>
              <XAxis dataKey="name" stroke="#333" tick={{fontSize: 10}} />
              <YAxis stroke="#333" tick={{fontSize: 10}} unit="W" />
              <Line type="monotone" dataKey="watts" stroke="#059669" strokeWidth={2} dot={{fill: '#059669'}} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* CO2 Emissions Mix */}
      <div>
        <h3 style={{ fontSize: '16px', marginBottom: '15px', borderLeft: '4px solid #10b981', paddingLeft: '10px' }}>Emissions Contribution Mix</h3>
        <div style={{ height: '300px', width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={devices.map(d => ({ name: d.device_name, value: d.co2_kg }))}
                cx="50%" cy="50%" outerRadius={80}
                dataKey="value"
                label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {devices.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={LIGHT_COLORS[index % LIGHT_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" height={36} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Footer */}
      <div style={{ marginTop: 'auto', paddingTop: '40px', fontSize: '10px', color: '#999', textAlign: 'center', borderTop: '1px solid #efefef' }}>
        CarbonTrack Enterprise Analysis • Proprietary and Confidential Data • Page 1 of 1
      </div>
    </div>
  )
}
