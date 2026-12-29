import { useEffect, useRef } from 'react'
import { TwistyPlayer } from 'cubing/twisty'

export default function ScramblePreview({ scramble }: { scramble: string }) {
  const mount = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const container = mount.current
    if (!container) return
    const player = new TwistyPlayer({
      puzzle: '3x3x3', alg: scramble, visualization: '2D',
      controlPanel: 'none', background: 'none', experimentalSetupAnchor: 'end',
    })
    player.style.width = '100%'
    player.style.height = '100%'
    container.append(player)
    return () => player.remove()
  }, [scramble])
  return <div ref={mount} style={{ height: '100%' }} aria-hidden="true" />
}
