import { useState, useEffect, useRef } from 'react'

/**
 * LiveRefreshTimer
 * Shows a countdown to the next live data push from the backend.
 *
 * Props:
 *   dataVersion    – increments on every WS push (sync interval + anchor)
 *   interval       – seconds between pushes (measured in App.jsx, default 5)
 *   lastLivePushAt – wall-clock ms of last WS message (keeps countdown continuous across route changes)
 */
export default function LiveRefreshTimer({ dataVersion, interval = 5, lastLivePushAt }) {
  const [secondsLeft, setSecondsLeft] = useState(interval)
  const intervalSecondsRef = useRef(interval)
  const pushAtRef = useRef(lastLivePushAt ?? Date.now())

  useEffect(() => {
    intervalSecondsRef.current = interval
  }, [interval])

  // New push: parent bumps lastLivePushAt and dataVersion
  useEffect(() => {
    if (lastLivePushAt != null) {
      pushAtRef.current = lastLivePushAt
    } else {
      pushAtRef.current = Date.now()
    }
    const elapsed = (Date.now() - pushAtRef.current) / 1000
    const cap = intervalSecondsRef.current
    setSecondsLeft(Math.max(0, Math.ceil(cap - elapsed)))
  }, [dataVersion, lastLivePushAt])

  // Tick every 200 ms — always use wall clock vs last push so timer keeps running on any page
  useEffect(() => {
    const tick = setInterval(() => {
      const cap = intervalSecondsRef.current
      const anchor = pushAtRef.current
      const elapsed = (Date.now() - anchor) / 1000
      const remaining = Math.max(0, cap - elapsed)
      setSecondsLeft(Math.ceil(remaining))
    }, 200)
    return () => clearInterval(tick)
  }, [])

  // Arc SVG progress ring
  const RADIUS = 10
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS
  const progress = secondsLeft / Math.max(interval, 1) // 1 → 0
  const dashOffset = CIRCUMFERENCE * (1 - progress)

  const isUrgent = secondsLeft <= 1

  return (
    <div
      title={`Live data refreshes every ${interval} seconds`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        background: isUrgent
          ? 'rgba(16,185,129,0.18)'
          : 'rgba(16,185,129,0.08)',
        border: `1px solid ${isUrgent ? 'rgba(16,185,129,0.6)' : 'rgba(16,185,129,0.25)'}`,
        borderRadius: '20px',
        padding: '4px 12px 4px 8px',
        backdropFilter: 'blur(6px)',
        transition: 'background 0.3s, border-color 0.3s',
        cursor: 'default',
        userSelect: 'none',
      }}
    >
      {/* Animated arc ring */}
      <svg width="24" height="24" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
        {/* Track */}
        <circle
          cx="12" cy="12" r={RADIUS}
          fill="none"
          stroke="rgba(16,185,129,0.15)"
          strokeWidth="2.5"
        />
        {/* Progress arc */}
        <circle
          cx="12" cy="12" r={RADIUS}
          fill="none"
          stroke="#10b981"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 12 12)"
          style={{ transition: 'stroke-dashoffset 0.2s linear' }}
        />
        {/* Pulsing dot in center */}
        <circle
          cx="12" cy="12" r="2.5"
          fill={isUrgent ? '#10b981' : '#6ee7b7'}
          style={{ animation: isUrgent ? 'ctPulse 0.6s ease-in-out infinite' : 'ctPulse 2s ease-in-out infinite' }}
        />
      </svg>

      {/* Text */}
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
        <span style={{
          fontSize: '9px',
          fontWeight: '700',
          letterSpacing: '0.08em',
          color: '#6ee7b7',
          textTransform: 'uppercase',
        }}>
          Next Update In
        </span>
        <span style={{
          fontSize: '13px',
          fontWeight: '700',
          fontFamily: 'monospace',
          color: isUrgent ? '#10b981' : '#d1fae5',
          transition: 'color 0.3s',
        }}>
          {secondsLeft}s
        </span>
      </div>

      <style>{`
        @keyframes ctPulse {
          0%, 100% { opacity: 1; r: 2.5px; }
          50%       { opacity: 0.4; r: 1.5px; }
        }
      `}</style>
    </div>
  )
}
