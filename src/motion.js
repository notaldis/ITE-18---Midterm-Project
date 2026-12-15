const numberFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
})

const countStates = new WeakMap()
const revealObservers = new WeakMap()

function formatCount(value) {
  return numberFormatter.format(Math.round(value))
}

function animateCount(element, state, target) {
  cancelAnimationFrame(state.frame)

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    state.current = target
    element.textContent = formatCount(target)
    return
  }

  const start = state.current
  const startTime = performance.now()
  const duration = 900

  function update(now) {
    const progress = Math.min((now - startTime) / duration, 1)
    const eased = 1 - Math.pow(1 - progress, 3)
    state.current = start + (target - start) * eased
    element.textContent = formatCount(state.current)

    if (progress < 1) {
      state.frame = requestAnimationFrame(update)
    } else {
      state.current = target
      element.textContent = formatCount(target)
    }
  }

  state.frame = requestAnimationFrame(update)
}

export const countUpDirective = {
  mounted(element, binding) {
    const target = Number(binding.value)
    if (!Number.isFinite(target)) return

    const state = { current: 0, frame: 0, target, observer: null, hasEntered: false }
    countStates.set(element, state)
    element.textContent = formatCount(0)

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      state.current = target
      element.textContent = formatCount(target)
      return
    }

    if (!('IntersectionObserver' in window)) {
      state.hasEntered = true
      animateCount(element, state, target)
      return
    }

    state.observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      state.hasEntered = true
      state.observer.disconnect()
      animateCount(element, state, state.target)
    }, { threshold: 0.15 })
    state.observer.observe(element)
  },

  updated(element, binding) {
    const state = countStates.get(element)
    const target = Number(binding.value)
    if (!state || !Number.isFinite(target) || target === Number(binding.oldValue)) return

    state.target = target
    if (state.hasEntered) animateCount(element, state, target)
  },

  beforeUnmount(element) {
    const state = countStates.get(element)
    state?.observer?.disconnect()
    if (state) cancelAnimationFrame(state.frame)
    countStates.delete(element)
  },
}

export const revealDirective = {
  mounted(element) {
    element.classList.add('scroll-reveal')

    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || !('IntersectionObserver' in window)
    ) {
      element.classList.add('is-visible')
      return
    }

    const observer = new IntersectionObserver(([entry]) => {
      element.classList.toggle('is-visible', entry.isIntersecting)
    }, {
      threshold: 0.08,
      rootMargin: '0px 0px -24px 0px',
    })
    revealObservers.set(element, observer)
    observer.observe(element)
  },

  beforeUnmount(element) {
    revealObservers.get(element)?.disconnect()
    revealObservers.delete(element)
  },
}
