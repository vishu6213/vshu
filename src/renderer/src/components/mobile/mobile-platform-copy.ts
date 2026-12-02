import type { Platform } from './MobileHero'
import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'

export type InstallCopy = { ctaLabel: string; url: string }

export const ANDROID_INSTALL_GUIDE_URL = 'https://vshu.dev/docs/android-apk'
export const VSHU_MOBILE_RELEASE_URL =
  'https://github.com/vishu6213/vshu/releases/tag/mobile-latest'
export const VSHU_ANDROID_APK_DOWNLOAD_URL =
  'https://github.com/vishu6213/vshu/releases/download/mobile-latest/Vshu-mobile-android.apk'

export function getInstallCopy(platform: Platform, t: Translate = translate): InstallCopy {
  return platform === 'ios'
    ? {
        ctaLabel: t('auto.components.mobile.mobile.platform.copy.iosDownload', 'Get iOS Build'),
        url: VSHU_MOBILE_RELEASE_URL
      }
    : {
        ctaLabel: t('auto.components.mobile.mobile.platform.copy.androidDownload', 'Download APK'),
        url: VSHU_ANDROID_APK_DOWNLOAD_URL
      }
}
