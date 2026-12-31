'use client'

import { useEffect, useRef } from 'react'
import s from '../story.module.css'

export function Canvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const root = canvas.parentElement!
    const query = matchMedia(
      '(prefers-reduced-motion: reduce), (max-height: 550px), (max-width: 700px) and (max-height: 715px)',
    )
    let cleanup: (() => void) | undefined
    let generation = 0
    function reset() {
      generation++
      cleanup?.()
      cleanup = undefined
      root.removeAttribute('data-live')
      window.dispatchEvent(new Event('scenechange'))
    }
    async function start() {
      reset()
      const id = generation
      if (query.matches) return
      const context = canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      })
      if (!context) return
      try {
        const { mount } = await import('./scene')
        if (id !== generation) return
        const stop = await mount(canvas, context, () => id === generation)
        if (id !== generation) stop()
        else cleanup = stop
      } catch {
        if (id === generation) reset()
      }
    }
    canvas.addEventListener('webglcontextlost', reset)
    query.addEventListener('change', start)
    start()
    return () => {
      canvas.removeEventListener('webglcontextlost', reset)
      query.removeEventListener('change', start)
      reset()
    }
  }, [])
  return <canvas ref={ref} className={s.canvas} aria-hidden="true" />
}
