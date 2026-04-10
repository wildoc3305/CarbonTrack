import { NavLink, useLocation, useNavigate } from 'react-router-dom'

const commonLinks = [
  { path: 'dashboard', icon: '▦', label: 'Grid Dashboard' },
  { path: 'insights', icon: '◈', label: 'AI Insights' },
  { path: 'reports', icon: '◻', label: 'Data Reports' },
]

export default function Sidebar() {
  const location = useLocation()
  const navigate = useNavigate()

  // Default to live if standard path or root
  const isLive = location.pathname.startsWith('/live') || location.pathname === '/'
  const activePrefix = isLive ? '/live' : '/historical'

  const toggleMode = (target) => {
    if (target === 'live' && !isLive) {
      navigate(location.pathname.replace('/historical', '/live'))
    } else if (target === 'historical' && isLive) {
      navigate(location.pathname.replace('/live', '/historical'))
    }
  }

  return (
    <div style={{
      width: '210px', minHeight: '100vh',
      background: '#0b0e14',
      borderRight: '1px solid #1e2d1c',
      padding: '1.25rem 0',
      display: 'flex', flexDirection: 'column', flexShrink: 0,
      position: 'sticky', top: 0, height: '100vh'
    }}>
      <div style={{ padding: '0 1.25rem 1.5rem', borderBottom: '1px solid #1e2d1c' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '30px', height: '30px', borderRadius: '8px',
            background: '#10b981',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '15px', flexShrink: 0
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fafafa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" />
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
            </svg>
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: '800', color: '#fafafa', letterSpacing: '-.01em' }}>CarbonTrack</div>
          </div>
        </div>
      </div>

      <div style={{ margin: '1rem .75rem 0', paddingBottom: '1rem' }}>
        {/* iOS-Style Context Toggle */}
        <div style={{
          background: '#0b0e14', padding: '4px', borderRadius: '8px', border: '1px solid #1e2d1c',
          display: 'flex', marginBottom: '1.5rem', position: 'relative'
        }}>
          <div style={{
            position: 'absolute', top: '4px', bottom: '4px', width: 'calc(50% - 4px)',
            background: '#1c2e19', borderRadius: '6px', transition: 'left 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
            left: isLive ? '4px' : '50%'
          }} />

          <div onClick={() => toggleMode('live')} style={{
            flex: 1, textAlign: 'center', fontSize: '11px', fontWeight: '600', padding: '6px 0',
            color: isLive ? '#fafafa' : '#4d754b', zIndex: 1, cursor: 'pointer', transition: 'color 0.2s', letterSpacing: '0.05em'
          }}>
            LIVE FEED
          </div>
          <div onClick={() => toggleMode('historical')} style={{
            flex: 1, textAlign: 'center', fontSize: '11px', fontWeight: '600', padding: '6px 0',
            color: !isLive ? '#fafafa' : '#4d754b', zIndex: 1, cursor: 'pointer', transition: 'color 0.2s', letterSpacing: '0.05em'
          }}>
            DATASET
          </div>
        </div>

        <div style={{ fontSize: '9px', fontWeight: '700', color: '#10b981', letterSpacing: '.1em', textTransform: 'uppercase', padding: '0 .5rem', marginBottom: '10px' }}>
          {isLive ? 'Active Session' : 'Workspace'}
        </div>

        {commonLinks.map(link => (
          <NavLink key={link.path} to={`${activePrefix}/${link.path}`}
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: '9px',
              padding: '8px 12px', borderRadius: '7px', marginBottom: '1px',
              textDecoration: 'none', fontSize: '13px', fontWeight: isActive ? '600' : '400',
              transition: 'all 0.15s',
              background: isActive ? 'rgba(16,185,129,0.14)' : 'transparent',
              color: isActive ? '#fafafa' : '#8a9e88',
              borderLeft: isActive ? '2px solid #10b981' : '2px solid transparent',
            })}>
            <span style={{ fontSize: '12px', opacity: 0.8 }}>{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </div>

      <div style={{ flex: 1 }} />

      <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid #1e2d1c' }}>
        <div style={{ fontSize: '9px', color: '#3a5235', letterSpacing: '.08em', fontWeight: '700', textTransform: 'uppercase' }}>
          Track Carbon Emission
        </div>
      </div>
    </div>
  )
}