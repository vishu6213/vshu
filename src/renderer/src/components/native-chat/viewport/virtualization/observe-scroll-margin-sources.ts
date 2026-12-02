// Why: the scroll margin is not re-read on every render (that forced layout per commit), so rows
// above the window — the older-history row coming or going, a header growing — must report
// themselves. Observing the scroller and its direct children covers both.
export function observeScrollMarginSources(
  container: HTMLElement,
  onChange: () => void
): () => void {
  const observer = new ResizeObserver(onChange)
  const observeAll = (): void => {
    observer.observe(container)
    for (const child of Array.from(container.children)) {
      observer.observe(child)
    }
  }
  observeAll()
  const childObserver =
    typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver(() => {
          observeAll()
          onChange()
        })
  childObserver?.observe(container, { childList: true })
  return () => {
    childObserver?.disconnect()
    observer.disconnect()
  }
}
