import StatCards from '../components/StatCards'
import PowerChart from '../components/PowerChart'
import DeviceTable from '../components/DeviceTable'
import AlertBanner from '../components/AlertBanner'
import ServerPieChart from '../components/ServerPieChart'
import NeutralityProgress from '../components/NeutralityProgress'
import DatasetUploader from '../components/DatasetUploader'
import LiveRefreshTimer from '../components/LiveRefreshTimer'
import ReportTemplate from '../components/ReportTemplate'
import RegionBadge from '../components/RegionBadge'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { useState } from 'react'

export default function Dashboard({ devices, summary, mode, onDatasetChange, dataVersion, liveInterval, lastLivePushAt }) {
  const isLive = mode === 'live'
  const [isGenerating, setIsGenerating] = useState(false)

  const handleDownloadPDF = async () => {
    const element = document.getElementById('report-template-container')
    if (!element) return
    if (!summary) {
      window.alert('Load dashboard data first, then try downloading the report.')
      return
    }

    setIsGenerating(true)
    const prev = {
      display: element.style.display,
      position: element.style.position,
      left: element.style.left,
      top: element.style.top,
      width: element.style.width,
    }
    // On-screen but visually hidden: html2canvas often fails on width 0 / off-DOM clones
    element.style.display = 'block'
    element.style.position = 'fixed'
    element.style.left = '-9999px'
    element.style.top = '0'
    element.style.width = '794px'
    element.style.opacity = '1'
    element.style.visibility = 'visible'
    element.style.pointerEvents = 'none'

    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      await new Promise((r) => setTimeout(r, 400))

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 1200,
        windowHeight: element.scrollHeight + 100,
      })

      const imgData = canvas.toDataURL('image/png', 1.0)
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pageW = pdf.internal.pageSize.getWidth()
      const pageH = pdf.internal.pageSize.getHeight()
      const imgProps = pdf.getImageProperties(imgData)
      const imgW = pageW
      const imgH = (imgProps.height * imgW) / imgProps.width

      let heightLeft = imgH
      let y = 0

      pdf.addImage(imgData, 'PNG', 0, y, imgW, imgH)
      heightLeft -= pageH

      while (heightLeft > 1) {
        y -= pageH
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, y, imgW, imgH)
        heightLeft -= pageH
      }

      pdf.save(`CarbonTrack_Analysis_${new Date().toISOString().slice(0, 10)}.pdf`)
    } catch (error) {
      console.error('PDF Generation failed:', error)
      window.alert('Could not generate PDF. Check the browser console for details.')
    } finally {
      element.style.display = prev.display || 'none'
      element.style.position = prev.position || 'absolute'
      element.style.left = prev.left || '-10000px'
      element.style.top = prev.top || '0'
      element.style.width = prev.width || ''
      element.style.visibility = ''
      element.style.opacity = ''
      element.style.pointerEvents = ''
      setIsGenerating(false)
    }
  }

  return (
    <div className="page-enter">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div className="page-title">{isLive ? 'Live Infrastructure Monitor' : 'Host Dataset Analysis'}</div>
          <RegionBadge />
          {isLive && (
            <LiveRefreshTimer dataVersion={dataVersion} interval={liveInterval} lastLivePushAt={lastLivePushAt} />
          )}
        </div>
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
          : 'Analysis and forecasting based on the historical dataset provided by host'}
      </div>

      <AlertBanner mode={mode} />
      <NeutralityProgress summary={summary} />

      {!isLive && <DatasetUploader onUploadComplete={onDatasetChange} />}

      {summary && <StatCards summary={summary} />}

      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '1rem', marginBottom: '1rem' }}>
        <PowerChart devices={devices} mode={mode} />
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