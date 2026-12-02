import React, { useState } from 'react'
import { toast } from 'sonner'
import { lazyWithRetry } from '@/app-shell/startup/lazy-with-retry'
import { useMountedRef } from '@/hooks/useMountedRef'
import { useTranslate } from '@/i18n/use-translate'

const LazyHelpMenuItems = lazyWithRetry(
  () => import('./HelpMenuItems').then((module) => ({ default: module.HelpMenuItems })),
  { reloadKey: 'help-menu-items' }
)

const LazyMilestonesMenuItem = lazyWithRetry(
  () => import('./HelpMenuItems').then((module) => ({ default: module.MilestonesMenuItemContent })),
  { reloadKey: 'milestones-menu-item' }
)

export type SetupMilestones = { done: number; total: number }

/** Help's Milestones row (opens the setup guide). `badge` shows done/total as text (the rail's account menu). */
export function MilestonesMenuItem({
  milestones,
  progress = 'ring'
}: {
  milestones: SetupMilestones
  progress?: 'ring' | 'badge'
}): React.JSX.Element {
  return (
    <React.Suspense fallback={null}>
      <LazyMilestonesMenuItem milestones={milestones} progress={progress} />
    </React.Suspense>
  )
}

/** Help's menu rows, so the same Help can open from its own button or as a More submenu. */
export type HelpMenuController = {
  items: React.ReactNode
  dialog: React.ReactNode
  handleMenuOpenChange: (open: boolean) => void
}

/** `grouped`: links in one group, then updates + restart (the rail's account menu, which has its own groups above). */
export type HelpMenuDividers = 'default' | 'grouped'

export function useHelpMenuController(
  milestones: SetupMilestones | null,
  dividers: HelpMenuDividers = 'default'
): HelpMenuController {
  const t = useTranslate()
  const [isRestartingVshu, setIsRestartingVshu] = useState(false)
  const lastShowOnboardingAtRef = React.useRef(0)
  const mountedRef = useMountedRef()

  // Owned here, not by the menu items: selecting Restart closes the menu and unmounts the items,
  // so a failure handled there would never clear isRestartingVshu or show the error.
  const handleRestartVshu = (): void => {
    if (isRestartingVshu) {
      return
    }
    setIsRestartingVshu(true)
    toast.info(t('auto.components.sidebar.SidebarSettingsHelpMenu.5161eef55d', 'Restarting Vshu…'))
    void window.api.app.restart().catch((error) => {
      if (mountedRef.current) {
        setIsRestartingVshu(false)
        toast.error(
          t('auto.components.sidebar.SidebarSettingsHelpMenu.4e8f5710d3', "Couldn't restart Vshu."),
          { description: error instanceof Error ? error.message : undefined }
        )
      }
    })
  }

  const handleMenuOpenChange = (open: boolean): void => {
    if (open) {
      // Warm while users read the menu so the rows are loaded before they render.
      void import('./HelpMenuItems').catch(() => {})
    }
  }

  return {
    items: (
      <React.Suspense fallback={null}>
        <LazyHelpMenuItems
          milestones={milestones}
          dividers={dividers}
          isRestartingVshu={isRestartingVshu}
          onRestartVshu={handleRestartVshu}
          lastShowOnboardingAtRef={lastShowOnboardingAtRef}
        />
      </React.Suspense>
    ),
    dialog: null,
    handleMenuOpenChange
  }
}
