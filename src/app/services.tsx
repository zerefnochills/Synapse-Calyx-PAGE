'use client'
import { useState } from 'react'
import s from './story.module.css'
import { Arrow } from './ui'
const descriptions = [
  ['design', 'identities'],
  ['build', 'websites'],
  ['edit', 'films'],
]
export function Services({ services }: { services: { name: string; text: string }[] }) {
  const [index, change] = useState(0)
  return (
    <section className={s.network} data-dark="" aria-label="Services">
      <div aria-live="polite">
        <h2>
          We {descriptions[index][0]}
          <br />
          <span>{descriptions[index][1]}</span>
          <b>.</b>
        </h2>
        <p>{services[index].text}</p>
      </div>
      <div className={s.controls}>
        {services.map((service, i) => (
          <button key={service.name} onClick={() => change(i)} aria-pressed={index === i}>
            {service.name}
          </button>
        ))}
      </div>
      <div className={s.nodes} aria-hidden="true">
        {services.map((item, i) => (
          <span key={item.name} data-active={i === index}>
            {item.name}
          </span>
        ))}
      </div>
      <MotionToggle label="sphere rotation" />
      <a className="cta" href="/studio">
        Studio <Arrow direction={-45} />
      </a>
    </section>
  )
}

export function MotionToggle({ label }: { label: string }) {
  const [paused, setPaused] = useState(false)
  return (
    <button
      type="button"
      className={s.motionToggle}
      aria-label={(paused ? 'Resume ' : 'Pause ') + label}
      data-paused={paused}
      onClick={() => setPaused(!paused)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path fill="currentColor" d={paused ? 'M6 3 17 10 6 17Z' : 'M5 4h3v12H5zm7 0h3v12h-3z'} />
      </svg>
    </button>
  )
}
