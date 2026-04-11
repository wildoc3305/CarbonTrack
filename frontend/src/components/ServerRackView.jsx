export default function ServerRackView({ devices = [] }) {
  if (!devices || devices.length === 0) return null

  return (
    <div style={{
      background: '#0a0d14',
      border: '1px solid #1a2417',
      borderRadius: '8px',
      padding: '1.5rem',
      boxShadow: 'inset 0 0 20px rgba(0,0,0,0.5)',
      fontFamily: 'monospace'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #1a2417', paddingBottom: '0.5rem' }}>
        <h3 style={{ margin: 0, fontSize: '13px', color: '#8a9e88', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Data Center Rack topology</h3>
        <div style={{ fontSize: '11px', color: '#4d754b' }}>UNIT: CAB-A4</div>
      </div>
      
      <div style={{
        display: 'flex', flexDirection: 'column', gap: '8px',
        borderLeft: '4px solid #1f292e', borderRight: '4px solid #1f292e',
        padding: '0 8px'
      }}>
        {devices.map((device, i) => {
          // Status drives color logic
          const isWarning = device.status === 'warning';
          const isCritical = device.status === 'critical';
          const ledColor = isCritical ? '#ff4d4d' : isWarning ? '#ffb84d' : '#4dff4d';
          const ledBg = isCritical ? 'rgba(255,77,77,0.2)' : isWarning ? 'rgba(255,184,77,0.2)' : 'rgba(77,255,77,0.1)';
          
          return (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: '#12191b',
              border: '1px solid #233136',
              borderRadius: '4px',
              padding: '8px 16px',
              position: 'relative',
              overflow: 'hidden'
            }}>
              {/* Dynamic Heat Gradient overlay */}
              {(isWarning || isCritical) && (
                <div style={{
                  position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                  background: `linear-gradient(90deg, transparent 0%, ${ledBg} 100%)`,
                  pointerEvents: 'none'
                }} />
              )}
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', zIndex: 1 }}>
                <div style={{ color: '#4d754b', fontSize: '10px' }}>[2U]</div>
                <div style={{ color: '#fafafa', fontWeight: 'bold', fontSize: '14px' }}>{device.device_name}</div>
                <div style={{ 
                  background: '#0b0e14', padding: '2px 8px', borderRadius: '4px', 
                  fontSize: '11px', color: '#8a9e88', border: '1px solid #1a2417' 
                }}>
                  PID: 0x8F{i}A
                </div>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', zIndex: 1 }}>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <span style={{ fontSize: '11px', color: '#8a9e88' }}>PWR:</span>
                  <span style={{ fontSize: '11px', color: isCritical ? '#ff4d4d' : '#fafafa' }}>{device.watts}W</span>
                </div>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <span style={{ fontSize: '11px', color: '#8a9e88' }}>CO2:</span>
                  <span style={{ fontSize: '11px', color: isCritical ? '#ff4d4d' : '#fafafa' }}>{Number(device.co2_kg).toFixed(4)} kg/hr</span>
                </div>
                
                {/* Status LED */}
                <div style={{
                  width: '12px', height: '12px', borderRadius: '50%',
                  background: ledColor,
                  boxShadow: `0 0 10px ${ledColor}`
                }} title={device.status} />
              </div>
            </div>
          )
        })}
        {/* Empty placeholder rack slots to make it look hardware-realistic */}
        {[1,2].map(n => (
          <div key={`empty-${n}`} style={{
            height: '34px', background: '#0e1215', border: '1px solid #161e22',
            borderRadius: '4px', display: 'flex', alignItems: 'center', padding: '0 16px'
          }}>
            <div style={{ color: '#2a3b42', fontSize: '10px' }}>[1U - EMPTY]</div>
          </div>
        ))}
      </div>
    </div>
  )
}
