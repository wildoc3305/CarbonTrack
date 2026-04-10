import { useState, useRef } from 'react'
import axios from 'axios'

const API = 'http://localhost:8005'

export default function DatasetUploader({ onUploadComplete }) {
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const inputRef = useRef(null)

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
    setUploading(true)
    setError('')
    setSuccess('')

    const formData = new FormData()
    formData.append('file', file)

    try {
      await axios.post(`${API}/api/dataset/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setSuccess('Dataset uploaded successfully!')
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
      if (onUploadComplete) onUploadComplete()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to upload dataset.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="card" style={{ marginBottom: '1.5rem', background: '#0b0e14', border: '1px dashed #10b981' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end' }}>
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
              padding: '6px 14px', borderRadius: '6px', background: '#1e2d1c', color: '#fafafa', border: '1px solid #10b981', cursor: 'pointer', fontSize: '12px', fontWeight: '500'
            }}
          >
            Choose .csv file
          </button>
          
          {file && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', color: '#a1a1aa' }}>{file.name}</span>
              <button 
                onClick={handleUpload}
                disabled={uploading}
                style={{
                  padding: '6px 14px', borderRadius: '6px', background: '#10b981', color: '#0b0e14', border: 'none', cursor: uploading ? 'wait' : 'pointer', fontSize: '12px', fontWeight: '600'
                }}
              >
                {uploading ? 'Processing...' : 'Upload & Apply'}
              </button>
            </div>
          )}
        </div>
      </div>
      {(error || success) && (
        <div style={{ marginTop: '12px', padding: '8px', borderRadius: '6px', fontSize: '12px', fontWeight: '500', 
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
