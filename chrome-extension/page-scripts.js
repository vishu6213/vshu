// Functions below run inside the web page (chrome.scripting.executeScript); they must stay self-contained.

export function pageSnapshot() {
  const cssPath = (el) => {
    if (el.id) {
      return `#${CSS.escape(el.id)}`
    }
    const parts = []
    let cur = el
    while (cur && cur.nodeType === 1 && parts.length < 6) {
      let sel = cur.tagName.toLowerCase()
      const parent = cur.parentElement
      if (parent) {
        const same = Array.from(parent.children).filter((c) => c.tagName === cur.tagName)
        if (same.length > 1) {
          sel += `:nth-of-type(${same.indexOf(cur) + 1})`
        }
      }
      parts.unshift(sel)
      cur = parent
    }
    return parts.join(' > ')
  }
  const query =
    'a[href], button, input, textarea, select, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="combobox"], [contenteditable=""], [contenteditable="true"], [onclick]'
  const items = []
  for (const el of document.querySelectorAll(query)) {
    const r = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    const inView = r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth
    if (r.width < 2 || r.height < 2 || style.visibility === 'hidden' || style.display === 'none') {
      continue
    }
    const label = (
      el.innerText ||
      el.getAttribute('aria-label') ||
      el.getAttribute('placeholder') ||
      el.getAttribute('title') ||
      el.getAttribute('name') ||
      el.value ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80)
    items.push({
      ref: `@e${items.length + 1}`,
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type') || undefined,
      role: el.getAttribute('role') || undefined,
      label,
      href: el.tagName === 'A' ? el.getAttribute('href') || undefined : undefined,
      checked: typeof el.checked === 'boolean' ? el.checked : undefined,
      disabled: el.disabled === true ? true : undefined,
      inView,
      selector: cssPath(el),
      x: Math.round(r.left + r.width / 2),
      y: Math.round(r.top + r.height / 2)
    })
    if (items.length >= 150) {
      break
    }
  }
  return {
    title: document.title,
    url: location.href,
    scrollY: Math.round(scrollY),
    pageHeight: document.documentElement.scrollHeight,
    viewport: { width: innerWidth, height: innerHeight },
    text: (document.body?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 3000),
    elements: items
  }
}

export function pageLocate(selector) {
  if (!selector) {
    return null
  }
  const el = document.querySelector(selector)
  if (!el) {
    return null
  }
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
  const r = el.getBoundingClientRect()
  const x = Math.round(r.left + r.width / 2)
  const y = Math.round(r.top + r.height / 2)
  const top = document.elementFromPoint(x, y)
  return {
    x,
    y,
    rect: { left: r.left, top: r.top, width: r.width, height: r.height },
    tag: el.tagName.toLowerCase(),
    text: (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 60),
    covered: Boolean(top && top !== el && !el.contains(top) && !top.contains(el)),
    disabled: el.disabled === true
  }
}

export function pageFallbackClick(selector, x, y) {
  const el = selector ? document.querySelector(selector) : document.elementFromPoint(x, y)
  if (el) {
    el.click()
  }
}

export function pageFallbackType(selector, text) {
  const el = document.querySelector(selector)
  if (!el) {
    return
  }
  el.focus()
  if (el.isContentEditable) {
    el.textContent = text
  } else {
    el.value = text
  }
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

export function pageViewport() {
  return { width: innerWidth, height: innerHeight, scrollY: Math.round(scrollY) }
}

export function pageScrollTo(where) {
  window.scrollTo({
    top: where === 'top' ? 0 : document.documentElement.scrollHeight,
    behavior: 'smooth'
  })
}

export function pageScrollBy(dy) {
  window.scrollBy({ top: dy, behavior: 'smooth' })
}
