/**
 * Carga perezosa del widget de YouGlish (https://youglish.com/api/doc/js-api).
 * El script solo se pide la primera vez que se abre el panel de pronunciación.
 */

export interface YGEventFetch {
  query: string
  totalResult: number
}
export interface YGEventVideo {
  video: string
  trackNumber: number
}
export interface YGWidget {
  fetch(query: string, lang: string, accent?: string): void
  next(): void
  previous(): void
  replay(): void
  pause(): void
  play(): void
  setSpeed(rate: number): void
  close(): void
}
interface YGNamespace {
  Widget: new (el: string | HTMLElement, opts: Record<string, unknown>) => YGWidget
}

declare global {
  interface Window {
    YG?: YGNamespace
    onYouglishAPIReady?: () => void
  }
}

const SCRIPT = 'https://youglish.com/public/emb/widget.js'
let loading: Promise<YGNamespace> | null = null

export function loadYouGlish(timeoutMs = 15_000): Promise<YGNamespace> {
  if (window.YG?.Widget) return Promise.resolve(window.YG)
  if (!loading) {
    loading = new Promise<YGNamespace>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        loading = null
        reject(new Error('YouGlish no responde.'))
      }, timeoutMs)
      window.onYouglishAPIReady = () => {
        window.clearTimeout(timer)
        if (window.YG?.Widget) resolve(window.YG)
        else reject(new Error('YouGlish no se ha cargado bien.'))
      }
      const tag = document.createElement('script')
      tag.src = SCRIPT
      tag.async = true
      tag.onerror = () => {
        window.clearTimeout(timer)
        tag.remove()
        loading = null
        reject(new Error('No se pudo cargar YouGlish.'))
      }
      document.head.appendChild(tag)
    })
  }
  return loading
}

/** Texto que se busca: la expresión sin lo que va entre paréntesis ("reach out (to)" → "reach out"). */
export function pronunciationQuery(english: string): string {
  return english
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function externalLinks(q: string): { label: string; hint: string; url: string }[] {
  const e = encodeURIComponent(q)
  return [
    { label: 'YouGlish', hint: 'YouTube, acento US', url: `https://youglish.com/pronounce/${e}/english/us` },
    { label: 'PlayPhrase', hint: 'clips de pelis y series', url: `https://www.playphrase.me/#/search?q=${e}&language=en` },
    { label: 'Yarn', hint: 'clips con subtítulos', url: `https://getyarn.io/yarn-find?text=${e}` },
  ]
}
