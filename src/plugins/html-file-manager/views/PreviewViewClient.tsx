'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useLivePreview } from '@payloadcms/live-preview-react'

const HEIGHT_MESSAGE = 'html-file-preview-height'

/**
 * The uploaded HTML runs inside a sandboxed iframe (`allow-scripts` without
 * `allow-same-origin`), i.e. in a unique opaque origin. Its scripts and inline
 * handlers still work, but can no longer act with the admin's session the way
 * they did when the HTML was injected straight into the admin page.
 * The iframe reports its own height so the card grows with the content.
 */
export function buildPreviewDocument(bodyHtml: string, embedCss: string): string {
  return `<!doctype html><html><head><meta charset="utf-8">${embedCss}
<style>html,body{margin:0;background:transparent;color:rgba(226,232,240,0.95)}</style></head>
<body>${bodyHtml}
<script>(function(){function send(){parent.postMessage({type:'${HEIGHT_MESSAGE}',height:document.documentElement.scrollHeight},'*')}
if(window.ResizeObserver){new ResizeObserver(send).observe(document.documentElement)}window.addEventListener('load',send);send()})()</script>
</body></html>`
}

function SandboxedHtml({ bodyHtml, embedCss }: { bodyHtml: string; embedCss: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(400)
  const srcDoc = useMemo(() => buildPreviewDocument(bodyHtml, embedCss), [bodyHtml, embedCss])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return
      const data = event.data as { type?: unknown; height?: unknown }
      if (data?.type === HEIGHT_MESSAGE && typeof data.height === 'number' && Number.isFinite(data.height)) {
        setHeight(Math.min(Math.max(Math.ceil(data.height), 100), 20000))
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  return (
    <iframe
      ref={frameRef}
      title="HTMLプレビュー"
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
      srcDoc={srcDoc}
      style={{ width: '100%', height, border: 0, display: 'block', background: 'transparent' }}
    />
  )
}

export function PreviewViewClient({ initialData }: { initialData: any }) {
  const { data } = useLivePreview({
    initialData,
    serverURL: process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000',
    depth: 0,
  })

  return (
    // position:fixed + z-index:9999 covers the Payload admin chrome within the iframe
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#0a0a0f', overflowY: 'auto' }}>
      <div style={{ padding: '2rem', minHeight: '100%', position: 'relative' }}>
        {/* background blobs */}
        <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: '-10%', left: '-10%', width: '40%', height: '40%', borderRadius: '50%', background: 'rgba(226,255,61,0.06)', filter: 'blur(120px)' }} />
          <div style={{ position: 'absolute', bottom: '10%', right: '-5%', width: '30%', height: '30%', borderRadius: '50%', background: 'rgba(226,255,61,0.03)', filter: 'blur(100px)' }} />
        </div>

        <div style={{ maxWidth: '56rem', margin: '0 auto', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '2rem', padding: '2rem 3rem', boxShadow: '0 25px 50px rgba(0,0,0,0.5)', backdropFilter: 'blur(12px)', position: 'relative', zIndex: 1 }}>
          {data?.bodyHtml ? (
            <SandboxedHtml bodyHtml={data.bodyHtml} embedCss={data.embedCss || ''} />
          ) : (
            <div style={{ color: 'rgba(148,163,184,0.6)', fontStyle: 'italic', textAlign: 'center', padding: '5rem 0' }}>
              HTMLコンテンツが空、またはアップロードされていません。
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
