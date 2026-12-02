import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveProviderChildEnv } from './provider-process-launch'

describe('resolveProviderChildEnv', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  // zsh honors exported ARGV0, so agent tool shells ran host commands as `vshu-ide` (#49649).
  it('keeps the AppImage runtime out of Linux provider children', () => {
    vi.spyOn(process, 'platform', 'get').mockReturnValue('linux')
    const env = resolveProviderChildEnv(
      {
        env: {
          PATH: '/home/u/.config/vshu/linux-vshu-cli-shim:/tmp/.mount_vshuX/usr/bin:/usr/bin',
          VSHU_CLI_COMMAND: '/home/u/.config/vshu/linux-vshu-cli-shim/vshu'
        }
      },
      {
        APPIMAGE: '/home/u/Vshu.AppImage',
        APPDIR: '/tmp/.mount_vshuX',
        ARGV0: 'vshu-ide',
        OWD: '/home/u',
        LD_LIBRARY_PATH: '/tmp/.mount_vshuX/usr/lib',
        PATH: '/usr/bin',
        HOME: '/home/u'
      }
    )

    expect(env).toEqual({
      PATH: '/home/u/.config/vshu/linux-vshu-cli-shim:/usr/bin',
      VSHU_CLI_COMMAND: '/home/u/.config/vshu/linux-vshu-cli-shim/vshu',
      HOME: '/home/u'
    })
  })
})
