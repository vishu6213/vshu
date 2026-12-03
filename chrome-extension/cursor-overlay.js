;(() => {
  // A reloaded extension orphans older copies of this script (chrome.runtime.id becomes undefined),
  // so only trust the install flag while its runtime is still alive.
  const runtimeId = chrome.runtime?.id
  if (!runtimeId) {
    return
  }
  if (window.__vshuOverlayRuntime === runtimeId) {
    return
  }
  window.__vshuOverlayRuntime = runtimeId
  document.getElementById('__vshu_overlay_root')?.remove()
  document.getElementById('__vshu_overlay_style')?.remove()

  const ACCENT = '#7dd3fc'
  let root = null
  let cursorEl = null
  let labelEl = null
  let highlightEl = null
  let badgeEl = null
  let badgeText = null
  let stopBtn = null
  let hideTimer = null
  let paused = false
  let lastX = null
  let lastY = null

  const css = `
    #__vshu_overlay_root { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    #__vshu_glow { position: absolute; inset: 0; opacity: 0; transition: opacity 260ms ease;
      box-shadow: inset 0 0 0 2px ${ACCENT}99, inset 0 0 38px 2px ${ACCENT}33; }
    #__vshu_glow.on { opacity: 1; }
    #__vshu_cursor { position: absolute; top: 0; left: 0; width: 26px; height: 26px; opacity: 0;
      will-change: transform; transition: transform var(--vshu-dur, 260ms) cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;
      filter: drop-shadow(0 3px 8px rgba(0,0,0,0.5)); }
    #__vshu_cursor.on { opacity: 1; }
    #__vshu_cursor svg { display: block; transition: transform 120ms ease; transform-origin: 4px 3px; }
    #__vshu_cursor.press svg { transform: scale(0.8); }
    #__vshu_cursor_label { position: absolute; left: 22px; top: 20px; background: rgba(10,12,18,0.94); color: #f5f7fb;
      border: 1px solid ${ACCENT}88; border-radius: 999px; padding: 3px 9px; font-size: 11px; font-weight: 600;
      letter-spacing: 0.02em; white-space: nowrap; max-width: 220px; overflow: hidden; text-overflow: ellipsis;
      box-shadow: 0 6px 16px rgba(0,0,0,0.4); }
    .__vshu_ring { position: absolute; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 999px;
      border: 2px solid ${ACCENT}; background: ${ACCENT}33; animation: __vshu_ripple 520ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    @keyframes __vshu_ripple { 0% { transform: scale(0.4); opacity: 1; } 100% { transform: scale(3.4); opacity: 0; } }
    #__vshu_box { position: absolute; border: 2px solid ${ACCENT}; background: ${ACCENT}14; border-radius: 6px; opacity: 0;
      transition: left 180ms ease, top 180ms ease, width 180ms ease, height 180ms ease, opacity 160ms ease;
      box-shadow: 0 0 0 1px rgba(10,12,18,0.5), 0 0 18px ${ACCENT}55; }
    #__vshu_box.on { opacity: 1; }
    #__vshu_badge { position: absolute; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 9px;
      background: rgba(10,12,18,0.94); color: #f5f7fb; border: 1px solid rgba(255,255,255,0.16); border-radius: 999px;
      padding: 6px 8px 6px 12px; font-size: 12px; font-weight: 500; opacity: 0; transform: translateY(8px);
      transition: opacity 180ms ease, transform 180ms ease; box-shadow: 0 10px 28px rgba(0,0,0,0.45); }
    #__vshu_badge.on { opacity: 1; transform: translateY(0); }
    #__vshu_dot { width: 8px; height: 8px; border-radius: 999px; background: ${ACCENT}; box-shadow: 0 0 9px ${ACCENT}; }
    #__vshu_badge.paused #__vshu_dot { background: #fbbf24; box-shadow: 0 0 9px #fbbf24; }
    #__vshu_stop { pointer-events: auto; cursor: pointer; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08);
      color: inherit; border-radius: 999px; padding: 3px 10px; font: inherit; font-size: 11px; font-weight: 600; }
    #__vshu_stop:hover { background: rgba(255,255,255,0.18); }
    @media (prefers-reduced-motion: reduce) { #__vshu_cursor { transition: none; } .__vshu_ring { animation: none; opacity: 0; } }
  `

  function build() {
    if (root && document.documentElement.contains(root)) {
      return
    }
    const style = document.createElement('style')
    style.id = '__vshu_overlay_style'
    style.textContent = css
    ;(document.head || document.documentElement).appendChild(style)

    root = document.createElement('div')
    root.id = '__vshu_overlay_root'
    root.innerHTML = `
      <div id="__vshu_glow"></div>
      <div id="__vshu_box"></div>
      <div id="__vshu_cursor">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none"><path d="M4 3L19 10.5L12.2 12.6L9.5 19.5L4 3Z" fill="${ACCENT}" stroke="#0b0d12" stroke-width="1.6" stroke-linejoin="round"/></svg>
        <span id="__vshu_cursor_label">Vshu</span>
      </div>
      <div id="__vshu_badge"><span id="__vshu_dot"></span><span id="__vshu_badge_text">Vshu is working</span><button id="__vshu_stop" type="button">Stop</button></div>`
    document.documentElement.appendChild(root)
    cursorEl = root.querySelector('#__vshu_cursor')
    labelEl = root.querySelector('#__vshu_cursor_label')
    highlightEl = root.querySelector('#__vshu_box')
    badgeEl = root.querySelector('#__vshu_badge')
    badgeText = root.querySelector('#__vshu_badge_text')
    stopBtn = root.querySelector('#__vshu_stop')
    stopBtn.addEventListener('click', () => {
      try {
        chrome.runtime.sendMessage({ type: paused ? 'vshu_user_resume' : 'vshu_user_stop' })
      } catch {}
    })
  }

  function glowOn(on) {
    root.querySelector('#__vshu_glow').classList.toggle('on', on)
  }

  function showBadge(text) {
    badgeText.textContent = text
    badgeEl.classList.add('on')
    glowOn(true)
  }

  function hideAll() {
    if (paused || !root) {
      return
    }
    cursorEl.classList.remove('on')
    highlightEl.classList.remove('on')
    badgeEl.classList.remove('on')
    glowOn(false)
  }

  function scheduleHide() {
    clearTimeout(hideTimer)
    hideTimer = setTimeout(hideAll, 3800)
  }

  function moveCursor(x, y, label, rect) {
    build()
    const dist = lastX === null ? 0 : Math.hypot(x - lastX, y - lastY)
    cursorEl.style.setProperty(
      '--vshu-dur',
      `${Math.round(Math.min(620, Math.max(180, dist * 0.55)))}ms`
    )
    if (lastX === null) {
      cursorEl.style.transition = 'none'
      cursorEl.style.transform = `translate3d(${x}px, ${y}px, 0)`
      void cursorEl.offsetWidth
      cursorEl.style.transition = ''
    }
    cursorEl.style.transform = `translate3d(${x}px, ${y}px, 0)`
    lastX = x
    lastY = y
    cursorEl.classList.add('on')
    labelEl.textContent = label || 'Vshu'
    if (rect && rect.width > 0 && rect.height > 0) {
      Object.assign(highlightEl.style, {
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`
      })
      highlightEl.classList.add('on')
    } else {
      highlightEl.classList.remove('on')
    }
    showBadge(label ? `Vshu · ${label}` : 'Vshu is working')
    scheduleHide()
  }

  function pulseClick(x, y, label, rect) {
    moveCursor(x, y, label || 'Click', rect)
    cursorEl.classList.add('press')
    setTimeout(() => cursorEl && cursorEl.classList.remove('press'), 160)
    const ring = document.createElement('div')
    ring.className = '__vshu_ring'
    ring.style.left = `${x}px`
    ring.style.top = `${y}px`
    root.appendChild(ring)
    setTimeout(() => ring.remove(), 560)
  }

  function setPaused(value) {
    build()
    paused = value
    badgeEl.classList.toggle('paused', value)
    stopBtn.textContent = value ? 'Resume' : 'Stop'
    if (value) {
      showBadge('Paused by you')
      cursorEl.classList.remove('on')
      highlightEl.classList.remove('on')
    } else {
      showBadge('Vshu resumed')
      scheduleHide()
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') {
      return
    }
    if (msg.type === 'vshu_cursor_move') {
      moveCursor(msg.x ?? lastX ?? 120, msg.y ?? lastY ?? 120, msg.label, msg.rect)
    } else if (msg.type === 'vshu_cursor_click') {
      pulseClick(msg.x ?? lastX ?? 120, msg.y ?? lastY ?? 120, msg.label, msg.rect)
    } else if (msg.type === 'vshu_status') {
      build()
      showBadge(`Vshu · ${msg.label || 'working'}`)
      scheduleHide()
    } else if (msg.type === 'vshu_paused') {
      setPaused(Boolean(msg.paused))
    } else if (msg.type === 'vshu_cursor_hide') {
      paused = false
      hideAll()
    } else {
      return
    }
    sendResponse({ ok: true })
  })
})()
