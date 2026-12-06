import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownLeft, ArrowUpRight, Check, ChevronRight, Copy, LockKeyhole, Radio, RefreshCw, Shield, Signal, X } from 'lucide-react'
import { createSatelliteId, isValidSatelliteId } from './lib/satellite-id'
import { SecureSession } from './lib/secure-session'

type Notice = { kind: 'ok' | 'error'; text: string } | null

export default function App() {
  const [satelliteId, setSatelliteId] = useState(() => createSatelliteId())
  const [peerId, setPeerId] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [activePanel, setActivePanel] = useState<'identity' | 'connect'>('identity')
  const [copied, setCopied] = useState(false)
  const [signalStatus, setSignalStatus] = useState<'not-built' | 'initializing' | 'ready'>('not-built')
  const [fingerprint, setFingerprint] = useState<string | null>(null)
  const [secureSession] = useState(() => new SecureSession())

  const normalizedPeer = useMemo(() => peerId.toUpperCase().trim(), [peerId])

  useEffect(() => {
    const dispose = () => secureSession.close()
    window.addEventListener('pagehide', dispose)
    return () => {
      window.removeEventListener('pagehide', dispose)
      dispose()
    }
  }, [secureSession])

  async function initializeSignal() {
    setSignalStatus('initializing')
    try {
      const result = await secureSession.initialize()
      setFingerprint(result.publicKeyFingerprint)
      setSignalStatus('ready')
      setNotice({ kind: 'ok', text: 'Local libsignal identity initialized in memory.' })
    } catch (error) {
      setSignalStatus('not-built')
      const message = error instanceof Error ? error.message : 'Signal runtime initialization failed.'
      setNotice({ kind: 'error', text: message })
    }
  }

  async function copyId() {
    try {
      await navigator.clipboard.writeText(satelliteId)
      setCopied(true)
      setNotice({ kind: 'ok', text: 'Satellite ID copied to clipboard.' })
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setNotice({ kind: 'error', text: 'Clipboard access is unavailable in this browser.' })
    }
  }

  function connect() {
    if (!isValidSatelliteId(normalizedPeer)) {
      setNotice({ kind: 'error', text: 'Enter a valid Chromedisk Satellite ID.' })
      return
    }
    setNotice({
      kind: 'error',
      text: 'Peer discovery is not active yet. Phase 2 will connect the signaling transport.',
    })
  }

  function rotateId() {
    setSatelliteId(createSatelliteId())
    setNotice({ kind: 'ok', text: 'A new temporary Satellite ID was generated.' })
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Chromedisk home">
          <span className="brand-mark"><span /></span>
          <span>CHROMEDISK</span>
        </a>
        <div className="top-meta"><span className="live-dot" /> PRIVATE LINK <span className="meta-divider" /> BUILD 01</div>
        <button className="icon-button" aria-label="Close notice" onClick={() => setNotice(null)}><X size={16} /></button>
      </header>

      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-line" /> PRIVATE COMMUNICATION NETWORK</div>
        <h1>Connection<br /><em>without</em> identity.</h1>
        <p className="hero-copy">A direct, temporary channel between devices.<br />No account. No inbox. No stored conversation.</p>
        <div className="hero-status"><span className="status-ring"><Radio size={15} /></span><span>NETWORK STANDBY</span><span className="status-separator">/</span><span className="muted">AWAITING PEER</span></div>
      </section>

      <section className="workspace">
        <nav className="panel-tabs" aria-label="Connection options">
          <button className={activePanel === 'identity' ? 'tab active' : 'tab'} onClick={() => setActivePanel('identity')}><ArrowUpRight size={15} /> YOUR SATELLITE ID</button>
          <button className={activePanel === 'connect' ? 'tab active' : 'tab'} onClick={() => setActivePanel('connect')}><ArrowDownLeft size={15} /> CONNECT TO PEER</button>
        </nav>

        {activePanel === 'identity' ? (
          <section className="identity-panel">
            <div className="panel-heading"><div><span className="section-index">01 / LOCAL IDENTITY</span><h2>Your address in the network.</h2></div><span className="temporary-tag">TEMPORARY</span></div>
            <div className="id-card">
              <div className="id-card-top"><span>CHROMEDISK SATELLITE ADDRESS</span><span className="id-state"><span className="live-dot" /> GENERATED LOCALLY</span></div>
              <div className="satellite-id">{satelliteId}</div>
              <div className="id-card-bottom"><span>Share this ID with one peer to initiate a connection.</span><button className="copy-button" onClick={copyId}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'COPIED' : 'COPY ID'}</button></div>
            </div>
            <div className="action-row"><button className="primary-button" onClick={() => setActivePanel('connect')}>CONNECT TO A PEER <ChevronRight size={16} /></button><button className="secondary-button" onClick={rotateId}><RefreshCw size={14} /> ROTATE ID</button></div>
            <p className="micro-note"><LockKeyhole size={13} /> This address is not an encryption key. Cryptographic identity is established separately.</p>
            <div className="signal-runtime">
              <div className="signal-runtime-copy"><span className="section-index">LOCAL CRYPTOGRAPHIC IDENTITY</span><strong>{signalStatus === 'ready' ? 'LIBSIGNAL INITIALIZED' : signalStatus === 'initializing' ? 'INITIALIZING WEBASSEMBLY' : 'RUNTIME NOT INITIALIZED'}</strong><small>{fingerprint ? `PUBLIC KEY · ${fingerprint.slice(0, 24)}…` : 'Private identity material stays in memory and is cleared on page exit.'}</small></div>
              <button className="secondary-button" onClick={initializeSignal} disabled={signalStatus === 'initializing' || signalStatus === 'ready'}>{signalStatus === 'initializing' ? 'LOADING…' : signalStatus === 'ready' ? 'INITIALIZED' : 'INITIALIZE SIGNAL'}</button>
            </div>
          </section>
        ) : (
          <section className="connect-panel">
            <div className="panel-heading"><div><span className="section-index">02 / PEER DISCOVERY</span><h2>Enter a Satellite ID.</h2></div><span className="temporary-tag">NO ACCOUNT</span></div>
            <label className="field-label" htmlFor="peer-id">RECIPIENT SATELLITE ADDRESS</label>
            <div className="peer-input-wrap"><Signal size={17} /><input id="peer-id" value={peerId} onChange={(event) => setPeerId(event.target.value)} placeholder="CD-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} /><button onClick={() => setPeerId('')} aria-label="Clear Satellite ID"><X size={15} /></button></div>
            <button className="primary-button connect-button" onClick={connect}>REQUEST CONNECTION <ChevronRight size={16} /></button>
            <p className="micro-note"><Shield size={13} /> A Satellite ID locates a peer. It does not authenticate or encrypt a session.</p>
          </section>
        )}
      </section>

      <section className="architecture">
        <div className="architecture-title"><span className="section-index">SYSTEM STATUS</span><span className="muted">PHASE 01 FOUNDATION</span></div>
        <div className="status-grid">
          <div className="status-item"><span className="status-icon"><Activity size={15} /></span><div><strong>IDENTITY GENERATION</strong><small>LOCAL · ACTIVE</small></div><span className="state-mark good">READY</span></div>
          <div className="status-item"><span className="status-icon"><LockKeyhole size={15} /></span><div><strong>SIGNAL PROTOCOL</strong><small>LIBSIGNAL WASM · EXPERIMENTAL ADAPTER</small></div><span className={signalStatus === 'ready' ? 'state-mark good' : 'state-mark pending'}>{signalStatus === 'ready' ? 'LOADED' : 'NOT LOADED'}</span></div>
          <div className="status-item"><span className="status-icon"><Radio size={15} /></span><div><strong>PEER TRANSPORT</strong><small>EPHEMERAL SIGNALING · PHASE 02</small></div><span className="state-mark pending">OFFLINE</span></div>
        </div>
      </section>

      <footer className="footer"><span>CHROMEDISK © 2026</span><span>NO ACCOUNTS <i /> NO MESSAGE ARCHIVE <i /> NO PERSISTENT IDENTITY</span><span className="footer-version">CD / 01</span></footer>

      {notice && <div className={notice.kind === 'ok' ? 'notice success' : 'notice'} role="status"><span>{notice.kind === 'ok' ? <Check size={15} /> : <Activity size={15} />}</span>{notice.text}<button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={14} /></button></div>}
    </main>
  )
}
