import { type Ref, useEffect, useImperativeHandle, useRef } from 'react'
import '../../assets/ui/particles/particles.css'
import { loadParticleAssets } from './loadParticleAssets.ts'
import { createParticlePlayer, type ParticlePlayer } from './player.ts'

export type ParticleCanvasHandle = Pick<ParticlePlayer, 'burst'>

export interface ParticleCanvasProps {
  ref?: Ref<ParticleCanvasHandle>
  className?: string
}

/**
 * A transparent layer that plays effects over its nearest positioned parent.
 * Bursts asked for before the textures have loaded are dropped.
 */
export function ParticleCanvas({ ref, className }: ParticleCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const player = useRef<ParticlePlayer>(null)

  useEffect(() => {
    let unmounted = false
    loadParticleAssets()
      .then((assets) => {
        if (!unmounted) player.current = createParticlePlayer({ canvas: canvas.current!, assets })
      })
      // The game works without particles, so a failed download is not fatal.
      .catch((error: unknown) => console.warn(error))
    return () => {
      unmounted = true
      player.current?.destroy()
      player.current = null
    }
  }, [])

  useImperativeHandle(ref, () => ({ burst: (...args) => player.current?.burst(...args) }), [])

  return <canvas ref={canvas} className={className ? `bb-particles ${className}` : 'bb-particles'} aria-hidden="true" />
}
