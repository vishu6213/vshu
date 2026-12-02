/** Standalone compiled `vshud` executable names used by zero-Node distribution slots. */
export const VSHUD_STANDALONE_POSIX_EXECUTABLE = 'vshud'
export const VSHUD_STANDALONE_WINDOWS_EXECUTABLE = 'vshud.exe'

export function vshudStandaloneExecutable(target: string): string {
  return target === 'win32' || target.startsWith('win32-')
    ? VSHUD_STANDALONE_WINDOWS_EXECUTABLE
    : VSHUD_STANDALONE_POSIX_EXECUTABLE
}
