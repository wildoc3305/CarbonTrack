import { useState, useRef, useEffect } from 'react'
import axios from 'axios'

const API = 'http://localhost:8005'

export default function DatasetUploader({ onUploadComplete }) {
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [regions, setRegions] = useState({})
  const [selectedRegion, setSelectedRegion] = useState('')
  const inputRef = useRef(null)

  // Fetch region list on mount
  useEffect(() => {
    fetch(`${API}/api/regions`)
      .then(r => r.json())
      .then(data => {
        setRegions(data)
        // Pre-select India (default)
        setSelectedRegion('India')
      })
      .catch(e => console.warn('[DatasetUploader] Could not load regions:', e))
  }, [])

  const handleFileChange = (e) => {
    const selected = e.target.files[0]
    if (selected && selected.name.endsWith('.csv')) {
      setFile(selected)
      setError('')
      setSuccess('')
    } else {
      setError('Please select a valid .csv file.')
      setFile(null)
    }
  }

  const handleUpload = async () => {
    if (!file) return
    if (!selectedRegion) {
      setError('Please select a region before uploading.')
      return
    }
    setUploading(true)
    setError('')
    setSuccess('')

    const formData = new FormData()
    formData.append('file', file)
    formData.append('region', selectedRegion)

    try {
      const resp = await axios.post(`${API}/api/dataset/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      const regionInfo = resp.data?.region
      const regionMsg = regionInfo
        ? ` Emission factor set to ${regionInfo.factor} kg CO₂/kWh (${regionInfo.name}).`
        : ''
      setSuccess(`Dataset uploaded successfully!${regionMsg}`)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      if (onUploadComplete) onUploadComplete()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to upload dataset.')
    } finally {
      setUploading(false)
    }
  }

  const regionEntries = Object.entries(regions)

  const CATEGORY_COLORS = {
    'High-carbon':     '#f87171',
    'Medium-carbon':   '#fbbf24',
    'Low-carbon':      '#4ade80',
    'Very low-carbon': '#38bdf8',
  }

  return (
    <div className="card" style={{ marginBottom: '1.5rem', background: '#0b0e14', border: '1px dashed #10b981' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ flex: 1, minWidth: '260px' }}>
          <div className="section-title" style={{ color: '#fafafa' }}>Custom Dataset Upload</div>
          <div style={{ fontSize: '13px', color: '#8a9e88', marginTop: '6px', maxWidth: '600px', lineHeight: '1.5' }}>
            Replace the default 3-server historical dataset globally. You can upload your own history to train the ML forecast and AI insights.
            <br/><br/>
            <strong>Required Column Exact Schema:</strong><br/>
            <span style={{ color: '#a1a1aa', fontFamily: 'monospace', background: '#1c2e19', padding: '2px 6px', borderRadius: '4px' }}>Timestamp</span> (YYYY-MM-DD HH:MM)<br/>
            <span style={{ color: '#a1a1aa', fontFamily: 'monospace', background: '#1c2e19', padding: '2px 6px', borderRadius: '4px' }}>Server_ID</span> (e.g. S1, Server-A)<br/>
            <span style={{ color: '#a1a1aa', fontFamily: 'monospace', background: '#1c2e19', padding: '2px 6px', borderRadius: '4px' }}>Power_Usage_Watts</span> (numeric values)
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end', minWidth: '200px' }}>
          {/* Region selector */}
          {regionEntries.length > 0 && (
            <div style={{ width: '100%' }}>
              <label style={{ fontSize: '11px', color: '#8a9e88', display: 'block', marginBottom: '4px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Grid Region *
              </label>
              <select
                id="region-select"
                value={selectedRegion}
                onChange={e => setSelectedRegion(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  borderRadius: '6px',
                  background: '#131a1e',
                  color: selectedRegion && regions[selectedRegion]
                    ? CATEGORY_COLORS[regions[selectedRegion].category] || '#fafafa'
                    : '#fafafa',
                  border: '1px solid #10b981',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  outline: 'none',
                }}
              >
                <option value="" disabled>Select a region…</option>
                {regionEntries.map(([name, info]) => (
                  <option key={name} value={name} title={info.source || undefined}>
                    {name} — {info.factor} kg CO₂/kWh ({info.category})
                  </option>
                ))}
              </select>
              {selectedRegion && regions[selectedRegion]?.source && (
                <div style={{ fontSize: '10px', color: '#6b7c6b', marginTop: '6px', lineHeight: 1.35 }}>
                  Source: {regions[selectedRegion].source}
                </div>
              )}
            </div>
          )}

          {/* File picker */}
          <input
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            ref={inputRef}
            style={{ display: 'none' }}
          />
          <button
            onClick={() => inputRef.current?.click()}
            style={{
              padding: '6px 14px', borderRadius: '6px', background: '#1e2d1c',
              color: '#fafafa', border: '1px solid #10b981', cursor: 'pointer',
              fontSize: '12px', fontWeight: '500', width: '100%'
            }}
          >
            Choose .csv file
          </button>

          {file && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%' }}>
              <span style={{ fontSize: '12px', color: '#a1a1aa', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</span>
              <button
                onClick={handleUpload}
                disabled={uploading || !selectedRegion}
                style={{
                  padding: '6px 14px', borderRadius: '6px',
                  background: uploading || !selectedRegion ? '#1e2d1c' : '#10b981',
                  color: uploading || !selectedRegion ? '#8a9e88' : '#0b0e14',
                  border: 'none', cursor: uploading || !selectedRegion ? 'not-allowed' : 'pointer',
                  fontSize: '12px', fontWeight: '600', whiteSpace: 'nowrap'
                }}
              >
                {uploading ? 'Processing…' : 'Upload & Apply'}
              </button>
            </div>
          )}
        </div>
      </div>

      {(error || success) && (
        <div style={{
          marginTop: '12px', padding: '8px', borderRadius: '6px', fontSize: '12px', fontWeight: '500',
          background: error ? '#2e0a0a' : '#1c2e19',
          color: error ? '#f87171' : '#fafafa',
          border: `1px solid ${error ? '#842029' : '#10b981'}`
        }}>
          {error || success}
        </div>
      )}
    </div>
  )
}
