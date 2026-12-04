import { useEffect, useState } from 'react'
import QRCodeBrowser from 'qrcode/lib/browser'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'
import { MobilePane } from './MobilePane'
import {
  getMobileOverviewSearchEntry,
  getMobileSidebarShortcutSearchEntry
} from './mobile-settings-search'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { MobileRelayBetaNotice } from '../../mobile/pairing/MobileRelayBetaNotice'
import { VSHU_ANDROID_APK_DOWNLOAD_URL } from '../../mobile/mobile-platform-copy'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

export function MobileSettingsPane(): React.JSX.Element {
  const t = useTranslate()
  const showMobileButton = useAppStore((s) => s.settings?.showMobileButton === true)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const [showDownloadQr, setShowDownloadQr] = useState(false)
  const [androidQr, setAndroidQr] = useState<string | null>(null)

  useEffect(() => {
    if (!showDownloadQr || androidQr) {
      return
    }
    let cancelled = false
    void QRCodeBrowser.toDataURL(VSHU_ANDROID_APK_DOWNLOAD_URL, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 144
    })
      .then((android) => {
        if (!cancelled) {
          setAndroidQr(android)
        }
      })
      .catch((error: unknown) => {
        // Why: QR is optional chrome; a failed encode must not surface as an unhandled rejection.
        console.warn('[mobile-settings] download QR generation failed', error)
      })
    return () => {
      cancelled = true
    }
  }, [showDownloadQr, androidQr])

  return (
    <div className="space-y-8">
      <SettingsGroup>
        <SearchableSetting
          title={t('auto.components.settings.MobileSettingsPane.e7a3ae8c4e', 'Mobile')}
          description={t(
            'auto.components.settings.MobileSettingsPane.174f4a3c6d',
            'Control terminals and agents from your phone.'
          )}
          keywords={getMobileOverviewSearchEntry().keywords}
          className="py-3"
        >
          <div className="space-y-2 text-xs text-muted-foreground">
            <p>
              {t(
                'auto.components.settings.MobileSettingsPane.installIntro',
                'Install Vshu Mobile for'
              )}{' '}
              <button
                type="button"
                // Link the pinned release APK until Android distribution moves to Google Play.
                onClick={(event) => openAppHttpLink(VSHU_ANDROID_APK_DOWNLOAD_URL, { event })}
                className="cursor-pointer underline underline-offset-2 hover:text-foreground"
              >
                {t('auto.components.settings.MobileSettingsPane.androidApkLabel', 'Android APK')}
              </button>
              {' · '}
              <button
                type="button"
                onClick={() => setShowDownloadQr((open) => !open)}
                className="cursor-pointer underline underline-offset-2 hover:text-foreground"
              >
                {showDownloadQr
                  ? t('auto.components.settings.MobileSettingsPane.hideDownloadQr', 'Hide QR')
                  : t('auto.components.settings.MobileSettingsPane.showDownloadQr', 'Scan QR')}
              </button>
              {' · '}
              <span>
                {t(
                  'auto.components.settings.MobileSettingsPane.iosComingSoon',
                  'iOS (Coming Soon)'
                )}
              </span>
              {t('auto.components.settings.MobileSettingsPane.installOutro', ', then pair below.')}
            </p>
            {showDownloadQr && androidQr ? (
              <div className="flex flex-wrap gap-4 pt-2">
                <div className="flex flex-col items-center gap-1.5 rounded-lg border border-border bg-card p-3">
                  <img
                    src={androidQr}
                    alt="Vshu Mobile Android APK download QR"
                    className="size-32 rounded bg-white p-1"
                  />
                  <span className="text-[11px] font-medium text-foreground">Android APK</span>
                </div>
              </div>
            ) : null}
            <MobileRelayBetaNotice />
          </div>
        </SearchableSetting>

        <SearchableSetting
          title={t(
            'auto.components.settings.MobileSettingsPane.49089c92b3',
            'Show Vshu Mobile button'
          )}
          description={t(
            'auto.components.settings.MobileSettingsPane.682293cadf',
            'Show the Vshu Mobile button at the top of the left sidebar.'
          )}
          keywords={getMobileSidebarShortcutSearchEntry().keywords}
        >
          {/* Why: the in-page removal toast points users to Settings > Mobile. */}
          <SettingsSwitchRow
            label={t(
              'auto.components.settings.MobileSettingsPane.49089c92b3',
              'Show Vshu Mobile button'
            )}
            description={t(
              'auto.components.settings.MobileSettingsPane.d4f2b65f30',
              'Show the Vshu Mobile shortcut in the sidebar.'
            )}
            checked={showMobileButton}
            onChange={() => updateSettings({ showMobileButton: !showMobileButton })}
          />
        </SearchableSetting>
      </SettingsGroup>

      <SettingsGroup>
        <MobilePane />
      </SettingsGroup>
    </div>
  )
}
