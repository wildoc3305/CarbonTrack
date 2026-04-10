import StatCards from '../components/StatCards'
import PowerChart from '../components/PowerChart'
import DeviceTable from '../components/DeviceTable'
import AlertBanner from '../components/AlertBanner'
import ServerPieChart from '../components/ServerPieChart'
import NeutralityProgress from '../components/NeutralityProgress'
import DatasetUploader from '../components/DatasetUploader'
import LiveRefreshTimer from '../components/LiveRefreshTimer'
import ReportTemplate from '../components/ReportTemplate'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { useState } from 'react'

export default function Dashboard({ devices, summary, mode, onDatasetChange }) {
  const isLive = mode === 'live'
  const [isGenerating, setIsGenerating] = useState(false)

  const handleDownloadPDF = async () => {
    setIsGenerating(true)
    const element = document.getElementById('report-template-container')
    
    // Ensure styles are forced for capture
    element.style.display = 'block'
    element.style.position = 'static'
    
    try {
      // Give charts a moment to settle
      await new Promise(resolve => setTimeout(resolve, 500))
      
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      })
      
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pdfWidth = pdf.internal.pageSize.getWidth()
      const imgProps = pdf.getImageProperties(imgData)
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight)
      pdf.save(`CarbonTrack_Analysis_${new Date().toISOString().slice(0,10)}.pdf`)
    } catch (error) {
      console.error('PDF Generation failed:', error)
    } finally {
      element.style.display = 'none'
      setIsGenerating(false)
    }
  }


  return (
    <div className="page-enter">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div className="page-title">{isLive ? 'Live Infrastructure Monitor' : 'Host Dataset Analysis'}</div>
        {!isLive && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button 
              onClick={handleDownloadPDF} 
              disabled={isGenerating}
              style={{
                background: '#10b981', 
                border: 'none', 
                color: '#ffffff',
                padding: '8px 16px', 
                borderRadius: '6px', 
                fontSize: '13px', 
                cursor: isGenerating ? 'not-allowed' : 'pointer',
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px', 
                fontWeight: '600',
                boxShadow: '0 4px 12px rgba(16,185,129,0.2)',
                transition: 'all 0.2s',
                opacity: isGenerating ? 0.7 : 1
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              {isGenerating ? 'Generating Report...' : 'Download Analysis Report (PDF)'}
            </button>
          </div>
        )}
      </div>
      <div className="page-sub">
        {isLive 
          ? 'Real-time telemetry and power consumption stream' 
          : 'Analysis and forecasting based on the 3-server historical dataset provided by host'}
      </div>

      <AlertBanner />
      <NeutralityProgress summary={summary} />

      {!isLive && <DatasetUploader onUploadComplete={onDatasetChange} />}

      {summary && <StatCards summary={summary} />}

      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '1rem', marginBottom: '1rem' }}>
        <PowerChart devices={devices} />
        <ServerPieChart devices={devices} />
      </div>

      <DeviceTable devices={devices} />

      {/* Hidden container for PDF capture */}
      <div id="report-template-container" style={{ 
        position: 'absolute', 
        left: '-10000px', 
        top: 0, 
        display: 'none',
        background: '#ffffff'
      }}>
        <ReportTemplate devices={devices} summary={summary} />
      </div>
    </div>
  )
}