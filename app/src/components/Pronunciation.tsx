import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { externalLinks, loadYouGlish, pronunciationQuery, type YGEventFetch, type YGEventVideo, type YGWidget } from '../lib/youglish'

type Status = 'offline' | 'loading' | 'ready' | 'empty' | 'error'

function themeColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = (name: string) => cs.getPropertyValue(name).trim()
  return {
    backgroundColor: v('--surface'),
    textColor: v('--text'),
    captionColor: v('--text'),
    keywordColor: v('--accent'),
    queryColor: v('--accent'),
    markerColor: v('--accent'),
    linkColor: v('--accent'),
    titleColor: v('--muted'),
    panelsBackgroundColor: v('--surface-2'),
  }
}

/** Botón que abre el panel de pronunciación con vídeos reales de YouGlish. */
export function PronunciationButton({ english, compact = false }: { english: string; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        className={compact ? 'link-btn yg-open' : 'yg-open yg-open-pill'}
        onClick={(e) => {
          e.stopPropagation()
          setOpen(true)
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" />
          <path d="M10 9.5v5l4.5-2.5z" />
        </svg>
        Ejemplos reales
      </button>
      {open && <PronunciationSheet english={english} onClose={() => setOpen(false)} />}
    </>
  )
}

export function PronunciationSheet({ english, onClose }: { english: string; onClose: () => void }) {
  const query = pronunciationQuery(english)
  const elId = `yg-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const widget = useRef<YGWidget | null>(null)
  const [status, setStatus] = useState<Status>(navigator.onLine ? 'loading' : 'offline')
  const [total, setTotal] = useState(0)
  const [track, setTrack] = useState(0)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState('')

  // Mientras está abierto, el repaso no reacciona al teclado (espacio, 1-4…)
  useEffect(() => {
    document.body.dataset.modal = '1'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      delete document.body.dataset.modal
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  useEffect(() => {
    if (status === 'offline') return
    let cancelled = false
    loadYouGlish()
      .then((YG) => {
        if (cancelled) return
        widget.current = new YG.Widget(elId, {
          components: 8 + 16 + 64, // subtítulos + velocidad + controles
          autoStart: 1,
          restrictionMode: 1,
          captionSize: 22,
          ...themeColors(),
          events: {
            onFetchDone: (e: YGEventFetch) => {
              setTotal(e.totalResult)
              setStatus(e.totalResult > 0 ? 'ready' : 'empty')
            },
            onVideoChange: (e: YGEventVideo) => setTrack(e.trackNumber),
            onError: () => {
              setStatus('error')
              setError('El vídeo no se pudo reproducir.')
            },
          },
        })
        widget.current.fetch(query, 'english', 'us')
      })
      .catch((e: Error) => {
        if (cancelled) return
        setStatus('error')
        setError(e.message)
      })
    return () => {
      cancelled = true
      try {
        widget.current?.close()
      } catch {
        /* el widget ya no existe */
      }
      widget.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, elId])

  const toggleSlow = () => {
    const next = !slow
    setSlow(next)
    widget.current?.setSpeed(next ? 0.75 : 1)
  }

  return createPortal(
    <div
      className="yg-backdrop"
      onClick={onClose}
      // El portal sigue dentro del árbol de React de la tarjeta: que los toques no la giren
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      data-testid="pronunciation"
    >
      <div className="yg-sheet" role="dialog" aria-modal="true" aria-label={`Pronunciación de ${query}`} onClick={(e) => e.stopPropagation()}>
        <header className="yg-head">
          <div>
            <p className="eyebrow">Pronunciación real · US</p>
            <h2 className="yg-query">{query}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        {status === 'offline' ? (
          <p className="yg-msg">Sin conexión. Los ejemplos reales necesitan internet; la voz del navegador sigue funcionando.</p>
        ) : (
          <>
            <div className={`yg-frame ${status === 'empty' || status === 'error' ? 'yg-hidden' : ''}`}>
              <div id={elId} />
              {status === 'loading' && <p className="yg-msg yg-overlay">Buscando ejemplos…</p>}
            </div>
            {status === 'empty' && <p className="yg-msg">YouGlish no tiene ejemplos de «{query}». Prueba en PlayPhrase o Yarn.</p>}
            {status === 'error' && <p className="yg-msg">{error} Prueba con los enlaces de abajo.</p>}
            {status === 'ready' && (
              <div className="yg-controls">
                <button className="btn" onClick={() => widget.current?.previous()} disabled={track <= 1} aria-label="Anterior">
                  ‹
                </button>
                <button className="btn" onClick={() => widget.current?.replay()}>
                  Repetir
                </button>
                <button className={`btn ${slow ? 'btn-on' : ''}`} onClick={toggleSlow}>
                  0.75×
                </button>
                <button className="btn" onClick={() => widget.current?.next()} disabled={track >= total} aria-label="Siguiente">
                  ›
                </button>
                <span className="muted small yg-count">
                  {track || 1} / {total}
                </span>
              </div>
            )}
          </>
        )}

        <div className="yg-links">
          {externalLinks(query).map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="yg-link">
              <b>{l.label}</b>
              <span className="muted small">{l.hint}</span>
            </a>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}
