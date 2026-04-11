import { useState, useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import axios from 'axios'
import Sidebar from './Sidebar'
import Dashboard from './pages/dashboard'
import Emissions from './pages/emissions'
import Insights from './pages/insights'
import Reports from './pages/Reports'

const API = 'http://localhost:8005'

export default function App() {
  const [liveData, setLiveData] = useState({ devices: [], summary: null })
  const [datasetData, setDatasetData] = useState({ devices: [], summary: null })
  const [lastUpdated, setLastUpdated] = useState('')
  const [dataVersion, setDataVersion] = useState(0)
  const [liveInterval, setLiveInterval] = useState(5) // seconds between WS pushes
  const [lastLivePushAt, setLastLivePushAt] = useState(() => Date.now())
  const lastMessageTimeRef = useRef(null)

  const fetchDatasetData = async () => {
    try {
      const [devRes, sumRes] = await Promise.all([
        axios.get(`${API}/api/devices`),
        axios.get(`${API}/api/summary`, { params: { mode: 'dataset' } }),
      ])
      setDatasetData({ devices: devRes.data, summary: sumRes.data })
    } catch (err) {
      console.error('Fetch dataset error:', err)
    }
  }

  useEffect(() => {
    fetchDatasetData()

    const seedLiveSummary = async () => {
      try {
        const { data } = await axios.get(`${API}/api/summary`, { params: { mode: 'live' } })
        setLiveData((prev) => ({ ...prev, summary: data }))
      } catch {
        /* buffer may be empty before first live tick */
      }
    }
    seedLiveSummary()

    // WebSockets Implementation
    let ws = null
    let reconnectTimeout = null

    const connectWS = () => {
      ws = new WebSocket('ws://localhost:8005/ws/live')
      
      ws.onopen = () => {
        console.log('WebSocket Connected!')
        setLastUpdated('Live Connection Active')
      }
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          const now = Date.now()
          if (lastMessageTimeRef.current !== null) {
            const gap = (now - lastMessageTimeRef.current) / 1000
            // Only update interval if it's a plausible push cadence (1–60s)
            if (gap >= 1 && gap <= 60) {
              setLiveInterval(Math.round(gap))
            }
          }
          lastMessageTimeRef.current = now
          setLastLivePushAt(now)
          setLiveData(data)
          setDataVersion(v => v + 1)
          setLastUpdated(new Date().toLocaleTimeString())
        } catch (e) {
          console.error("WS Parse error", e)
        }
      }
      
      ws.onclose = () => {
        setLastUpdated('Connection Lost. Reconnecting...')
        reconnectTimeout = setTimeout(connectWS, 5000)
      }
      
      ws.onerror = (err) => {
        console.error('WebSocket Error:', err)
        ws.close()
      }
    }

    connectWS()

    return () => {
      clearTimeout(reconnectTimeout)
      if (ws) ws.close()
    }
  }, [])

  return (
    <BrowserRouter>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar />
        <div style={{ flex: 1, padding: '2rem', overflowY: 'auto' }}>
          <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
            <Routes>
              <Route path="/" element={<Navigate to="/live/dashboard" replace />} />
              
              {/* LIVE ROUTES */}
              <Route path="/live/dashboard" element={<Dashboard devices={liveData.devices} summary={liveData.summary} mode="live" dataVersion={dataVersion} liveInterval={liveInterval} lastLivePushAt={lastLivePushAt} />} />
              <Route path="/live/insights" element={<Insights devices={liveData.devices} summary={liveData.summary} mode="live" dataVersion={dataVersion} liveInterval={liveInterval} lastLivePushAt={lastLivePushAt} />} />
              <Route path="/live/reports" element={<Reports devices={liveData.devices} mode="live" />} />
              
              {/* HISTORICAL ROUTES */}
              <Route path="/historical/dashboard" element={<Dashboard devices={datasetData.devices} summary={datasetData.summary} mode="dataset" onDatasetChange={fetchDatasetData} />} />
              <Route path="/historical/insights" element={<Insights devices={datasetData.devices} summary={datasetData.summary} mode="dataset" />} />
              <Route path="/historical/reports" element={<Reports devices={datasetData.devices} mode="dataset" />} />
              
              <Route path="/emissions" element={<Emissions />} />
            </Routes>
          </div>
        </div>
        <div style={{
          position: 'fixed', bottom: '1rem', right: '1rem',
          fontSize: '11px', color: '#10b981', display: 'flex',
          alignItems: 'center', gap: '6px'
        }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#96be8c', display: 'inline-block', animation: 'pulse 2s infinite' }}></span>
          Live Sync · {lastUpdated}
        </div>
      </div>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}`}</style>
    </BrowserRouter>
  )
}