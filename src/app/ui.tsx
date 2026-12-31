'use client'
import { useState, useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

export function Arrow({ direction = 0 }: { direction?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="arrow"
      style={{ transform: 'rotate(' + direction + 'deg)' }}
    >
      <path d="M3 12h18m-8-8 8 8-8 8" stroke="currentColor" strokeWidth="1.7" fill="none" />
    </svg>
  )
}

export function Header({ name }: { name: string }) {
  const path = usePathname()
  const header = useRef<HTMLElement>(null)
  useEffect(() => {
    const update = () => {
      const el = header.current
      if (!el) return
      const y = el.offsetHeight / 2
      const dark = Array.from(document.querySelectorAll('[data-dark]')).some((node) => {
        const r = node.getBoundingClientRect()
        return r.top <= y && r.bottom > y
      })
      el.classList.toggle('night', dark)
      el.classList.toggle('scrolled', window.scrollY > 24)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    window.addEventListener('scenechange', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('scenechange', update)
    }
  }, [path])
  return (
    <header className="mast" ref={header}>
      <a href="/" className="brand">
        <span aria-hidden="true" />
        {name}
      </a>
      <nav aria-label="Main">
        <a href="/work" aria-current={path.startsWith('/work') ? 'page' : undefined}>
          Work
        </a>
        <a href="/studio" aria-current={path === '/studio' ? 'page' : undefined}>
          Studio
        </a>
        <a href="/#contact">
          Contact <Arrow direction={-45} />
        </a>
      </nav>
    </header>
  )
}

export function Clock({ zone }: { zone: string }) {
  const ref = useRef<HTMLTimeElement>(null)
  useEffect(() => {
    const format = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: zone,
    })
    const tick = () => {
      if (ref.current) ref.current.textContent = format.format(new Date())
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [zone])
  return (
    <span className="clock meta">
      <time ref={ref} /> IST
    </span>
  )
}

type ContactProps = { title: string; studio: string; email: string | null; services: string[] }

export function Brief({ title, studio, email, services }: ContactProps) {
  const [chosen, choose] = useState<string[]>([])
  const [idea, setIdea] = useState('')
  const [timeline, setTimeline] = useState('')
  const [budget, setBudget] = useState('')
  const [status, setStatus] = useState('')
  const [fallback, setFallback] = useState('')
  const [reply, setReply] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const pending = state === 'sending'
  const locked = pending || state === 'sent'
  const inFlight = useRef(false)
  const brief = [
    'Hi ' + studio + ',',
    '',
    reply.trim() ? 'Reply to: ' + reply.trim() : '',
    idea.trim() || 'I’d like to discuss a project with you.',
    '',
    chosen.length ? 'Services: ' + chosen.join(', ') : '',
    timeline.trim() ? 'Timeline: ' + timeline.trim() : '',
    budget.trim() ? 'Budget: ' + budget.trim() : '',
  ]
    .join('\r\n')
    .trim()
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked || inFlight.current) return
    const website = new FormData(event.currentTarget).get('website')
    if (!idea.trim()) {
      setStatus('Please add a few words about your project.')
      return
    }
    inFlight.current = true
    reset()
    setState('sending')
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: reply.trim(),
          idea: idea.trim(),
          budget,
          timeline,
          services: chosen,
          website,
          id: crypto.randomUUID(),
        }),
      })
      const data = await response.json()
      if (!response.ok || data.ok !== true) {
        setState('error')
        setStatus(data.error || 'Could not send. Please try again.')
        return
      }
      setState('sent')
      setStatus('Thank you. Your inquiry was sent to ' + studio + '.')
    } catch {
      setState('error')
      setStatus('We couldn’t confirm delivery. Your brief is still here.')
    } finally {
      inFlight.current = false
    }
  }
  function reset() {
    if (state === 'error') setState('idle')
    setStatus('')
    setFallback('')
  }
  async function copy(text: string, label: string) {
    reset()
    try {
      await navigator.clipboard.writeText(text)
      setStatus(label + ' copied.')
    } catch {
      setStatus('Select and copy the text below.')
      setFallback(text)
    }
  }
  return (
    <div className="inquiry">
      <div className="invitation">
        <h2>
          {title}
          <span>.</span>
        </h2>
        {email && (
          <div className="direct">
            <span className="meta">Email us directly</span>
            <div>
              <a href={'mailto:' + email}>
                {email} <Arrow direction={-45} />
              </a>
              <button
                type="button"
                aria-label="Copy email address"
                title="Copy email address"
                onClick={() => copy(email, 'Email address')}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="21"
                  height="21"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <rect x="8" y="8" width="12" height="13" rx="2" />
                  <path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
      <form className="brief" method="post" onSubmit={submit} onChange={reset} aria-busy={pending}>
        <input type="hidden" name="website" defaultValue="" />
        <fieldset disabled={locked}>
          <legend>What can we help with?</legend>
          <div className="options">
            {services.map((name) => {
              const active = chosen.includes(name)
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    reset()
                    choose(active ? chosen.filter((item) => item !== name) : [...chosen, name])
                  }}
                >
                  {name}
                  <svg
                    viewBox="0 0 20 20"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                    fill="none"
                  >
                    <path d={active ? 'm3 10 5 5 9-10' : 'M3 10h14M10 3v14'} />
                  </svg>
                </button>
              )
            })}
          </div>
        </fieldset>
        <label>
          Your email
          <input
            type="email"
            name="email"
            maxLength={254}
            autoComplete="email"
            value={reply}
            onChange={(event) => setReply(event.target.value)}
            readOnly={locked}
            required
            placeholder="you@company.com"
          />
        </label>
        <label>
          Tell us about your project
          <textarea
            id="idea"
            rows={2}
            maxLength={2000}
            required
            readOnly={locked}
            value={idea}
            onChange={(event) => setIdea(event.target.value)}
            placeholder="What are you making and who is it for?"
          />
        </label>
        <div className="specifics">
          <label>
            Timeline <small>(optional)</small>
            <input
              maxLength={80}
              readOnly={locked}
              value={timeline}
              onChange={(event) => setTimeline(event.target.value)}
              placeholder="Launch date"
            />
          </label>
          <label>
            Budget <small>(optional)</small>
            <input
              maxLength={80}
              readOnly={locked}
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              placeholder="Approx. range"
            />
          </label>
        </div>
        <div className="actions">
          {email && (
            <button className="compose" type="submit" disabled={locked}>
              {pending ? 'Sending…' : state === 'sent' ? 'Inquiry sent' : 'Send inquiry'}{' '}
              <Arrow direction={-45} />
            </button>
          )}
          <button
            type="button"
            disabled={pending}
            className="copyBrief"
            onClick={() => copy(brief, 'Brief')}
          >
            Copy brief
          </button>
        </div>
        <p role="status" data-state={state}>
          {status ||
            (email
              ? 'Your inquiry goes directly to our studio.'
              : 'Copy your brief to share it yourself.')}
        </p>
        {fallback && (
          <textarea
            aria-label="Copy manually"
            readOnly
            onFocus={(e) => e.target.select()}
            value={fallback}
          />
        )}
      </form>
    </div>
  )
}
