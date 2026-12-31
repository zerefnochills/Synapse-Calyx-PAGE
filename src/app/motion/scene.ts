import * as T from 'three'
import { createFigure } from './figure'
import { createMetal } from './metal'
import { createPoints } from './points'
import s from '../story.module.css'

const smooth = T.MathUtils.smoothstep,
  mix = T.MathUtils.lerp
const clamp = (n: number) => Math.max(0, Math.min(1, n))

export async function mount(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  valid: () => boolean,
) {
  const root = canvas.parentElement!
  const find = (name: string) => root.querySelector<HTMLElement>('.' + s[name])!
  const lead = find('lead'),
    hero = find('hero'),
    network = find('network')
  const track = find('track'),
    stage = find('stage'),
    end = find('end')
  const selection = find('selection'),
    gallery = find('gallery'),
    view = find('view')
  const rotation = network.querySelector<HTMLElement>('.' + s.motionToggle)!,
    visorToggle = lead.querySelector<HTMLButtonElement>(':scope > button')!,
    shadow = find('shadow'),
    mark = end.querySelector('img')!
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(33, 1, 0.01, 120)
  const metal = await createMetal(renderer)
  const figure = createFigure(metal.material.envMap!)
  const { actor } = figure
  const walkToggle = selection.querySelector<HTMLButtonElement>('button')!
  const worldH = 2 * Math.tan((camera.fov * Math.PI) / 360)
  const runwayZ = 2.14 / (0.8 * worldH)
  const freeze = 0.18
  // Sample the exact visible pose once, independent of device resolution.
  figure.pose(freeze)
  scene.add(actor)
  camera.aspect = 0.5
  camera.position.set(0, 1.08, runwayZ)
  camera.updateProjectionMatrix()
  const target = new T.WebGLRenderTarget(320, 640)
  const pixels = new Uint8Array(320 * 640 * 4)
  const flat = new T.MeshBasicMaterial({ side: T.DoubleSide })
  scene.overrideMaterial = flat
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.readRenderTargetPixels(target, 0, 0, 320, 640, pixels)
  renderer.setRenderTarget(null)
  scene.overrideMaterial = null
  target.dispose()
  flat.dispose()
  const silhouette: number[] = []
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3]) silhouette.push(i / 4)
  const field = await createPoints(innerWidth <= 700, silhouette)
  const { points, uniforms: u } = field
  scene.add(points)
  const buttons = Array.from(network.querySelectorAll<HTMLButtonElement>('button[aria-pressed]'))
  const nodes = [
    [-0.37, 0.36],
    [0.48, 0.08],
    [-0.06, -0.48],
  ]
  let selected = Math.max(
      0,
      buttons.findIndex((button) => button.getAttribute('aria-pressed') === 'true'),
    ),
    orbit = 0,
    spinFrame = 0,
    lastSpin = 0,
    lastTime = 0,
    slowFrames = 0,
    reduced = false
  const goal = new T.Vector2(...nodes[selected])
  u.node.value.copy(goal)
  const { group, material } = metal
  scene.add(group)
  let heroHeight = 0,
    heroCenter = 0,
    frame = 0,
    width = 0,
    height = 0,
    small = false
  let active = true
  let walk = 0,
    walking = false,
    portrait = false,
    poseFrame = 0,
    lastPose = 0,
    turn = 0,
    poseAngle = 0,
    blend = 0
  function animatePose(now: number) {
    poseFrame = 0
    if (!active || document.hidden || !(walking || portrait)) return
    const delta = lastPose ? Math.min(75, now - lastPose) : 0
    lastPose = now
    if (portrait) {
      if (visorToggle.dataset.paused === 'true') return
      turn += delta * 0.00115
      figure.face.rotation.set(
        0.015 + 0.05 * Math.sin(turn * 0.62),
        poseAngle + 0.48 * Math.sin(turn),
        0.144 * Math.cos(turn),
      )
    } else if (walkToggle.dataset.paused === 'false') {
      walk = (walk + delta / 1510) % 1
      figure.pose(walk, blend, freeze)
    } else return
    if (!frame) renderer.render(scene, camera)
    poseFrame = requestAnimationFrame(animatePose)
  }
  function syncPose() {
    cancelAnimationFrame(poseFrame)
    lastPose = 0
    if (active && !document.hidden && (walking || portrait))
      poseFrame = requestAnimationFrame(animatePose)
  }
  const controller = new AbortController()
  const { signal } = controller
  function stop() {
    active = false
    controller.abort()
    cancelAnimationFrame(frame)
    cancelAnimationFrame(spinFrame)
    cancelAnimationFrame(poseFrame)
    selection.removeAttribute('data-running')
    field.dispose()
    figure.dispose()
    metal.dispose()
    root.style.removeProperty('background-color')
    renderer.dispose()
    root.querySelectorAll('[data-scene]').forEach((node) => {
      node.removeAttribute('style')
      node.removeAttribute('data-scene')
    })
    lead.removeAttribute('data-dark')
    stage.removeAttribute('data-dark')
    network.setAttribute('data-dark', '')
    end.setAttribute('data-dark', '')
    canvas.removeAttribute('style')
  }
  if (!valid())
    return () => {
      field.dispose()
      figure.dispose()
      metal.dispose()
      renderer.dispose()
    }
  // Native hash navigation can resolve against the shorter static layout.
  // Preserve the destination when the sticky tracks acquire their full height.
  const contact = document.getElementById('contact')
  const atContact =
    location.hash === '#contact' && contact && contact.getBoundingClientRect().top < innerHeight * 0.5
  // A shorter static page can clamp native restoration before the renderer loads.
  // Keep just the scroll offset for the current tab, never the contact fields.
  const key = 'synapse:scroll'
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
  let restore: number | undefined
  try {
    const raw = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    if (raw && (navigation?.type === 'reload' || navigation?.type === 'back_forward')) {
      const previous = JSON.parse(raw)
      if (
        previous.hash === location.hash &&
        previous.width === innerWidth &&
        previous.height === innerHeight
      )
        restore = previous.y
    }
    window.addEventListener(
      'pagehide',
      () => {
        try {
          sessionStorage.setItem(
            key,
            JSON.stringify({
              y: scrollY,
              width: innerWidth,
              height: innerHeight,
              hash: location.hash,
            }),
          )
        } catch {
          /* Storage can be disabled in private browsing. */
        }
      },
      { signal },
    )
  } catch {
    /* Keep native restoration when tab storage is unavailable. */
  }
  root.dataset.live = ''
  network.removeAttribute('data-dark')
  end.removeAttribute('data-dark')
  for (const el of [
    hero,
    network,
    rotation,
    visorToggle,
    shadow,
    gallery,
    view,
    selection,
    end,
    mark,
    end.firstElementChild,
  ])
    el?.setAttribute('data-scene', '')
  function visible(el: HTMLElement, alpha: number) {
    el.style.opacity = String(alpha)
    el.style.visibility = alpha < 0.001 ? 'hidden' : 'visible'
    el.style.pointerEvents = alpha < 0.25 ? 'none' : ''
  }
  function tone(el: HTMLElement, dark: boolean) {
    if (el.hasAttribute('data-dark') !== dark) {
      el.toggleAttribute('data-dark', dark)
      window.dispatchEvent(new Event('scenechange'))
    }
  }
  function resize() {
    if (!active) return
    width = canvas.clientWidth
    height = canvas.clientHeight
    small = width <= 700
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, reduced ? 1 : 1.5))
    renderer.setSize(width, height, false)
    u.resolution.value.set(width, height)
    u.sizes.value.set(height, mark.offsetHeight)
    u.phone.value = Number(small)
    u.captions.value = Number(Boolean(gallery))
    const available = (small ? find('intro') : find('preview')).offsetTop
    heroHeight = small
      ? Math.min(height * 0.5, width * 1.15, available * 1.05)
      : Math.min(width * (width < height ? 0.78 : 0.69), height * 1.08)
    heroCenter = Math.min(
      small ? 0.22 : width < height ? 0.16 : 0.19,
      (available - heroHeight * 0.46 - 26) / height,
    )
    u.dpr.value = renderer.getPixelRatio()
    points.geometry.setDrawRange(0, Math.min(small ? 3000 : 12000, field.count))
    request()
  }
  function request() {
    if (!frame && active) frame = requestAnimationFrame(draw)
  }
  // Only scene-local idle motion uses a clock. The dissolve follows the scroll position.
  function spin(now: number) {
    spinFrame = 0
    if (!active || document.hidden || !u.network.value || rotation.dataset.paused === 'true') return
    const elapsed = lastSpin ? Math.min(80, now - lastSpin) : 0
    lastSpin = now
    const step = elapsed * 0.00032
    orbit += step
    u.turn.value += step
    if (!frame) renderer.render(scene, camera)
    spinFrame = requestAnimationFrame(spin)
  }
  function syncSpin() {
    if (spinFrame) cancelAnimationFrame(spinFrame)
    spinFrame = 0
    lastSpin = 0
    if (!document.hidden && rotation.dataset.paused !== 'true' && u.network.value > 0)
      spinFrame = requestAnimationFrame(spin)
  }
  const pauseObserver = new MutationObserver(syncSpin)
  pauseObserver.observe(rotation, { attributes: true, attributeFilter: ['data-paused'] })
  signal.addEventListener('abort', () => pauseObserver.disconnect())
  document.addEventListener('visibilitychange', syncSpin, { signal })
  document.addEventListener('visibilitychange', syncPose, { signal })
  const walkObserver = new MutationObserver(syncPose)
  walkObserver.observe(visorToggle, { attributes: true, attributeFilter: ['data-paused'] })
  walkObserver.observe(walkToggle, { attributes: true, attributeFilter: ['data-paused'] })
  signal.addEventListener('abort', () => walkObserver.disconnect())
  function draw() {
    frame = 0
    const rect = track.getBoundingClientRect()
    const h = stage.offsetHeight
    const travel = clamp(-rect.top / (rect.height - h))
    // Keep the opening and work gallery at their original pace. Allocate
    // 35% of the longer track to collection, followed by a quiet hold.
    const p =
      travel < 0.46
        ? (travel * 0.77) / 0.46
        : travel < 0.56
          ? mix(0.77, 0.82, (travel - 0.46) / 0.1)
          : travel < 0.91
            ? mix(0.82, 0.946, (travel - 0.56) / 0.35)
            : mix(0.946, 1, (travel - 0.91) / 0.09)
    const entry = clamp(1 - rect.top / h)
    const scroll = clamp(-root.getBoundingClientRect().top / (lead.parentElement!.offsetHeight - h))
    const y = scroll * 1.55
    const approach = smooth(y, 0, 0.5)
    const intro = 1 - smooth(y, 0.015, 0.195)
    const exit = smooth(entry, 0.08, 0.59)
    const sphere = smooth(y, 0.79, 1.01) * (1 - smooth(entry, 0, 0.49))
    visible(hero, intro)
    hero.style.transform = 'translateY(' + -8 * (1 - intro) + 'svh)'
    visible(network, sphere)
    if (sphere > 0.9 && document.activeElement === find('anchor'))
      buttons[selected].focus({ preventScroll: true })
    tone(lead, y > 0.53 && entry < 0.28)
    root.style.backgroundColor = new T.Color(0xe6e4dc)
      .lerp(new T.Color(0x191a17), smooth(y, 0.24, 0.84) * (1 - exit))
      .getStyle()
    const dark = smooth(p, 0.675, 0.8)
    tone(stage, dark > 0.47)
    const disperse = smooth(p, 0.14, 0.36)
    const galleryAlpha = smooth(p, 0.34, 0.52) * (1 - smooth(p, 0.68, 0.77))
    visible(selection, smooth(entry, 0.19, 0.47) * (1 - smooth(p, 0.14, 0.37)))
    selection.toggleAttribute('data-running', entry > 0 && p < 0.37)
    shadow.style.opacity = String(1 - disperse)
    if (gallery) {
      visible(gallery, galleryAlpha)
      gallery.style.transform =
        'translateY(' + (-50 + (1 - smooth(p, 0.34, 0.56)) * 60 - smooth(p, 0.66, 0.79) * 70) + '%)'
    }
    visible(view, 1 - smooth(p, 0.67, 0.74))
    visible(end, dark)
    visible(end.firstElementChild as HTMLElement, smooth(p, 0.74, 0.782) * (1 - smooth(p, 0.82, 0.85)))
    visible(mark, smooth(p, 0.955, 0.997))
    canvas.style.visibility = rect.bottom <= 0 ? 'hidden' : 'visible'
    const spinning = u.network.value > 0
    u.network.value = sphere
    if (spinning !== sphere > 0) syncSpin()
    if (rect.bottom <= 0) {
      walking = portrait = false
      syncPose()
      return
    }
    const now = performance.now(),
      dt = now - lastTime
    lastTime = now
    if (!reduced && dt > 32 && dt < 115 && ++slowFrames >= 10) {
      reduced = true
      renderer.setPixelRatio(Math.min(1, devicePixelRatio))
      u.dpr.value = renderer.getPixelRatio()
    }
    points.visible = sphere > 0 || (p > 0.15 && p < 1)
    if (points.visible) {
      const limit = Math.min(small ? 3000 : 12000, field.count)
      // Lower density for sustained slow sphere interactions; the dissolve IDs never change.
      points.geometry.setDrawRange(0, reduced && sphere > 0 ? limit / 2 : limit)
      u.density.value = reduced && sphere > 0 ? 1.35 : 1
      u.turn.value = y * 2.3 + entry * 1.3 + orbit
      u.progress.value = p
      if (u.node.value.distanceToSquared(goal) > 0.00001) {
        u.node.value.lerp(goal, 0.18)
        request()
      }
    }
    const heroShot = entry === 0
    const blur = (small ? 5 : Math.min(12, width * 0.0065)) * (1 - smooth(y, 0, 0.33))
    canvas.style.filter = blur > 0.1 ? 'blur(' + blur + 'px)' : 'none'
    const wasWalking = walking,
      wasPortrait = portrait
    walking = !heroShot && entry > 0.07 && p < 0.15
    portrait = heroShot && y > 0.34 && y < 0.84
    const runway = !heroShot && entry > 0.07 && p < 0.392
    actor.visible = portrait || runway
    if (wasWalking !== walking || wasPortrait !== portrait) syncPose()
    group.visible = heroShot && y < 0.42
    const portraitAlpha = smooth(y, 0.34, 0.43) * (1 - smooth(y, 0.72, 0.84))
    visible(visorToggle, portraitAlpha)
    if (portrait) {
      figure.body.position.set(0, 1.04, 0)
      figure.torso.rotation.set(0, 0, 0)
      figure.head.rotation.set(0, 0, 0)
      poseAngle = mix(-0.53, 0.47, smooth(y, 0.39, 0.74))
      figure.face.rotation.set(
        0.015 + 0.05 * Math.sin(turn * 0.62),
        poseAngle + 0.48 * Math.sin(turn),
        0.144 * Math.cos(turn),
      )
      camera.clearViewOffset()
      camera.position.set(
        0,
        1.992,
        0.146 +
          mix(0.23, 0.36, smooth(y, 0.39, 0.72)) * Math.min(2.1, Math.max(1, 1.15 / camera.aspect)),
      )
      figure.cut.value = -2
      figure.logo.visible = true
    }
    if (runway) {
      blend = smooth(p, 0.09, 0.15)
      figure.pose(walk, blend, freeze)
      figure.face.rotation.set(0, 0, 0)
      figure.cut.value = mix(-0.18, 2.36, clamp((p - 0.155) / 0.22))
      figure.logo.visible = p < 0.333
      camera.position.set(0, 1.08, runwayZ)
      camera.setViewOffset(width, height, 0, -Math.max(0, rect.top), width, height)
    }
    canvas.style.opacity = String(portrait ? portraitAlpha : 1)
    if (portrait)
      canvas.style.filter =
        'grayscale(.8) brightness(.86) blur(' + (0.55 + (1 - portraitAlpha) * 15) + 'px)'
    if (portrait && y < 0.42) group.visible = false
    if (runway && entry < 0.74) {
      canvas.style.filter = 'blur(' + (1 - smooth(entry, 0.2, 0.74)) * 10 + 'px)'
      canvas.style.opacity = String(smooth(entry, 0.19, 0.69))
    }
    if (group.visible) {
      // Width and offset are specified on the front plane, in CSS pixels.
      camera.position.y = 0
      const front = mix((2 * height) / (worldH * heroHeight), 0.018, approach)
      const x = mix(small ? 0.61 : 0.8, 0.5, smooth(y, 0, 0.35))
      const cy = mix(heroCenter, 0.5, smooth(y, 0, 0.35))
      camera.position.z = front + 0.059
      camera.setViewOffset(width, height, (0.5 - x) * width, (0.5 - cy) * height, width, height)
      group.rotation.set(0, -0.22 * (1 - approach), -0.12 * (1 - approach))
      group.position.set(-0.063 * approach, 0.013 * approach, 0)
      material.opacity = 1 - smooth(y, 0.29, 0.35)
    }
    renderer.render(scene, camera)
  }
  const aim = (i: number) => {
    goal.set(nodes[i][0], nodes[i][1])
    request()
  }
  buttons.forEach((button, i) => {
    button.addEventListener(
      'click',
      () => {
        selected = i
        aim(i)
      },
      { signal },
    )
    for (const event of ['pointerenter', 'focus'])
      button.addEventListener(event, () => aim(i), { signal })
    for (const event of ['pointerleave', 'blur'])
      button.addEventListener(event, () => aim(selected), { signal })
  })
  window.addEventListener('resize', resize, { signal })
  window.addEventListener('scroll', request, { signal, passive: true })
  window.addEventListener('pageshow', resize, { signal })
  document.fonts.ready.then(resize)
  resize()
  if (restore !== undefined) window.scrollTo(0, restore)
  else if (atContact) contact.scrollIntoView()
  else if (navigation?.type === 'navigate' && location.hash === '#services')
    find('anchor').scrollIntoView()
  cancelAnimationFrame(frame)
  draw()
  window.dispatchEvent(new Event('scenechange'))
  return stop
}
