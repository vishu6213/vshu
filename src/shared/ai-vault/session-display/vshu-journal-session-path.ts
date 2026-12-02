const VSHU_JOURNAL_SESSION_MARKER = '#vshu-journal:'

export function buildVshuJournalSessionPath(dbPath: string, vshuSessionId: string): string {
  return `${dbPath}${VSHU_JOURNAL_SESSION_MARKER}${vshuSessionId}`
}

export function splitVshuJournalSessionPath(
  filePath: string
): { dbPath: string; vshuSessionId: string } | null {
  const index = filePath.lastIndexOf(VSHU_JOURNAL_SESSION_MARKER)
  if (index <= 0) {
    return null
  }
  const dbPath = filePath.slice(0, index)
  const vshuSessionId = filePath.slice(index + VSHU_JOURNAL_SESSION_MARKER.length)
  if (
    !vshuSessionId ||
    vshuSessionId.includes('/') ||
    vshuSessionId.includes('\\') ||
    vshuSessionId.includes('#')
  ) {
    return null
  }
  return { dbPath, vshuSessionId }
}

export function isVshuJournalSessionPath(filePath: string): boolean {
  return splitVshuJournalSessionPath(filePath) !== null
}
