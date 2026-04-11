import { useState } from 'react'
import axios from 'axios'

const API = 'http://localhost:8005'

const QUICK = [
  'Which server emits the most CO₂ right now?',
  'How to reduce CO₂ this week?',
  'Compare S1 vs S2 efficiency',
  'What is our carbon trend?'
]

export default function AIChat({ devices, summary, mode }) {
  const isLive = mode === 'live'
  const [messages, setMessages] = useState([
    { role: 'ai', text: isLive 
      ? 'Hi! I am monitoring your live telemetry feed. Ask me anything about current spikes or efficiency.' 
      : 'Hi! I have analyzed the historical dataset. Ask me about trends or server benchmarks.' 
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const send = async (q) => {
    const question = q || input.trim()
    if (!question || loading) return
    setInput('')
    setMessages(m => [...m, { role: 'user', text: question }])
    setLoading(true)
    try {
      const res = await axios.post(`${API}/api/ai/chat?mode=${mode}`, { question })
      setMessages(m => [...m, { role: 'ai', text: res.data.answer }])
    } catch {
      setMessages(m => [...m, { role: 'ai', text: 'Error contacting AI. Please try again.' }])
    }
    setLoading(false)
  }

  return (
    <div className="card">
      <div style={{ marginBottom: '1rem' }}>
        <div className="section-title">Ask your data anything</div>
      </div>

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '.875rem' }}>
        {QUICK.map((q, i) => (
          <button key={i} onClick={() => send(q)} disabled={loading}
            style={{
              fontSize: '11px', padding: '4px 10px', borderRadius: '20px',
              border: '1px solid #1c2e19', background: 'transparent',
              color: '#10b981', cursor: 'pointer', transition: 'all .15s'
            }}
            onMouseOver={e => { e.target.style.borderColor = '#96be8c'; e.target.style.color = '#96be8c' }}
            onMouseOut={e =>  { e.target.style.borderColor = '#1c2e19';  e.target.style.color = '#10b981' }}>
            {q}
          </button>
        ))}
      </div>

      <div style={{
        overflowY: 'auto', maxHeight: '220px',
        display: 'flex', flexDirection: 'column',
        gap: '8px', marginBottom: '.875rem',
        paddingRight: '4px'
      }}>
        {messages.map((m, i) => (
          <div key={i} style={{
            alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
            background: m.role === 'user' ? 'rgba(16,185,129,0.12)' : '#1a1f2e',
            color: m.role === 'user' ? '#fafafa' : '#a1a1aa',
            padding: '.625rem .875rem',
            borderRadius: m.role === 'user' ? '12px 12px 2px 12px' : '2px 12px 12px 12px',
            fontSize: '13px', lineHeight: 1.6, maxWidth: '88%',
            border: m.role === 'user' ? '1px solid rgba(16,185,129,0.25)' : '1px solid #27272a',
            animation: 'fadeUp 0.3s ease forwards'
          }}>{m.text}</div>
        ))}
        {loading && (
          <div style={{
            alignSelf: 'flex-start', background: '#1a1f2e',
            padding: '.625rem .875rem', borderRadius: '2px 12px 12px 12px',
            fontSize: '13px', color: '#10b981', border: '1px solid #27272a',
            display: 'flex', gap: '4px', alignItems: 'center'
          }}>
            {[0,1,2].map(i => (
              <span key={i} style={{
                width: '5px', height: '5px', borderRadius: '50%',
                background: '#96be8c', display: 'inline-block',
                animation: 'bounce 0.9s ease-in-out infinite',
                animationDelay: `${i * 0.15}s`
              }}></span>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '8px' }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
          placeholder="Ask about your servers..."
          style={{
            flex: 1, padding: '9px 14px', borderRadius: '8px',
            border: '1px solid #27272a', background: '#0b0e14',
            color: '#fafafa', fontSize: '13px'
          }}
        />
        <button onClick={() => send()} disabled={loading}
          style={{
            padding: '9px 18px', borderRadius: '8px',
            border: '1px solid rgba(16,185,129,0.3)',
            background: loading ? '#1a1f2e' : 'rgba(16,185,129,0.12)',
            color: '#96be8c', fontSize: '13px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontWeight: '600', transition: 'all .15s'
          }}>
          {loading ? '...' : 'Ask'}
        </button>
      </div>

      <style>{`@keyframes bounce{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-5px)}}`}</style>
    </div>
  )
}