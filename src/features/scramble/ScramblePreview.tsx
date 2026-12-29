import { useEffect, useRef } from 'react'
import { TwistyPlayer } from 'cubing/twisty'

export default function ScramblePreview({ scramble }: { scramble: string }) {
  const mount = useRef<HTMLDivElement>(null)
  const viewer = useRef<TwistyPlayer>(null)
  useEffect(() => {
    const container = mount.current
    if (!container) return
    const player = new TwistyPlayer({
      puzzle: '3x3x3', visualization: '2D', controlPanel: 'none', background: 'none',
    })
    player.style.width = '100%'
    player.style.height = '100%'
    container.append(player)
    viewer.current = player
    return () => {
      viewer.current = null
      player.remove()
    }
  }, [])
  useEffect(() => {
    if (viewer.current) viewer.current.experimentalSetupAlg = scramble
  }, [scramble])
  return <div ref={mount} style={{ height: '100%' }} aria-hidden="true" />
}
