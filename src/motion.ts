import { gsap } from 'gsap'
import { createGSAPFrameAdapter } from '../node_modules/@hyperframes/core/dist/adapters/gsap.js'
const values = { push: 0, opacity: 0, lift: 1 }
const animation = gsap
  .timeline({ paused: true })
  .to(values, { push: 1, duration: 1, ease: 'sine.inOut' }, 0)
  .to(values, { opacity: 1, lift: 0, duration: 0.12, ease: 'power2.out' }, 0)
  .to(values, { opacity: 0, duration: 0.09, ease: 'sine.inOut' }, 0.91)
const adapter = createGSAPFrameAdapter({ timeline: animation, fps: 30 })
export function motion(progress: number) {
  adapter.seekFrame(Math.min(1, Math.max(0, progress)) * 30)
  return values
}
