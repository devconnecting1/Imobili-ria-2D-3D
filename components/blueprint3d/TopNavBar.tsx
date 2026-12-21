'use client'

import { Settings, FilePlus, LayoutTemplate } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { useTranslations } from 'next-intl'
import { useIsMobile } from "@/hooks/use-media-query"

interface TopNavBarProps {
  activeTab: 'projects' | 'edit' | 'items'
  onTabChange: (tab: 'projects' | 'edit' | 'items') => void
  viewMode: '2d' | '3d'
  onViewModeChange: (mode: '2d' | '3d') => void
  onSettingsClick: () => void
  onSave: () => void
  onNew: () => void
  onTemplatesClick?: () => void
  currentBlueprintName?: string | null
}

export function TopNavBar({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeChange,
  onSettingsClick,
  onSave,
  onNew,
  onTemplatesClick,
  currentBlueprintName
}: TopNavBarProps) {
  const t = useTranslations('BluePrint.sidebar')
  const tMain = useTranslations('BluePrint.mainControls')
  const tView = useTranslations('BluePrint.viewToggle')
  const isMobile = useIsMobile()

  const tabs = [
    { id: 'projects' as const, label: t('projects') },
    { id: 'edit' as const, label: t('edit') },
    { id: 'items' as const, label: t('addItems') }
  ]

  if (isMobile) {
    const is2DEdit = activeTab === 'edit' && viewMode === '2d'

    return (
      <header
        className={cn(
          'h-14 w-full flex items-center justify-between px-2.5 gap-2',
          is2DEdit
            ? 'bg-transparent pointer-events-none'
            : 'bg-background/85 backdrop-blur-md border-b border-border/60 pointer-events-auto'
        )}
      >
        {/* Left: 2D/3D switch when editing/adding items, or section label on Projects */}
        {activeTab !== 'projects' ? (
          <div className="flex items-center gap-1.5 px-2.5 h-9 bg-background/90 backdrop-blur-sm rounded-full border border-border/60 shadow-sm pointer-events-auto shrink-0">
            <span
              className={cn(
                'text-xs font-medium transition-colors',
                viewMode === '2d' ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              2D
            </span>
            <Switch
              checked={viewMode === '3d'}
              onCheckedChange={(checked) => onViewModeChange(checked ? '3d' : '2d')}
              aria-label={tView('toggleView')}
            />
            <span
              className={cn(
                'text-xs font-medium transition-colors',
                viewMode === '3d' ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              3D
            </span>
          </div>
        ) : (
          <h1 className="text-base font-semibold text-foreground truncate px-1">
            {currentBlueprintName || t('projects')}
          </h1>
        )}

        {/* Right: Actions (hidden in 2D mode so Done button owns the right corner cleanly) */}
        {!is2DEdit && (
          <div className="flex items-center gap-1 shrink-0">
            {onTemplatesClick && (
              <Button
                onClick={onTemplatesClick}
                variant="outline"
                size="icon"
                aria-label={t('templates')}
                className="h-9 w-9"
              >
                <LayoutTemplate className="h-4 w-4" />
              </Button>
            )}

            <Button
              onClick={onNew}
              variant="outline"
              size="icon"
              aria-label={tMain('newPlan')}
              className="h-9 w-9"
            >
              <FilePlus className="h-4 w-4" />
            </Button>

            <Button
              onClick={onSave}
              variant="default"
              size="sm"
              className="h-9 px-2.5 text-xs font-medium whitespace-nowrap"
            >
              {tMain('savePlan')}
            </Button>

            <Button
              onClick={onSettingsClick}
              variant="outline"
              size="icon"
              className="h-9 w-9"
              aria-label={t('settings')}
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        )}
      </header>
    )
  }

  return (
    <div className="bg-transparent relative pointer-events-none h-14">
      {/* Left: Tabs - Hidden in 2D mode */}
      {!(activeTab === 'edit' && viewMode === '2d') && (
        <div className="absolute top-0 flex items-center pointer-events-auto left-4 h-14 gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'rounded-md font-medium transition-colors px-4 py-2 text-sm whitespace-nowrap',
                activeTab === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Center: 2D/3D Switch - Absolutely centered */}
      {activeTab === 'edit' && (
        <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 pointer-events-auto z-[100]">
          <div className="flex items-center bg-background/50 backdrop-blur-sm rounded-full border border-border/50 gap-3 px-4 py-2">
            <span
              className={cn(
                'font-medium transition-colors text-sm',
                viewMode === '2d' ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              2D
            </span>
            <Switch
              checked={viewMode === '3d'}
              onCheckedChange={(checked) => onViewModeChange(checked ? '3d' : '2d')}
              aria-label={tView('toggleView')}
            />
            <span
              className={cn(
                'font-medium transition-colors text-sm',
                viewMode === '3d' ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              3D
            </span>
          </div>
        </div>
      )}

      {/* Right: Tools - Hidden in 2D mode */}
      {!(activeTab === 'edit' && viewMode === '2d') && (
        <div className="absolute top-0 flex items-center pointer-events-auto right-4 h-14 gap-2">
          {/* Template Button */}
          {onTemplatesClick && (
            <Button
              onClick={onTemplatesClick}
              variant="outline"
              size="sm"
              aria-label={t('templates')}
              className="whitespace-nowrap"
            >
              <LayoutTemplate className="h-4 w-4 mr-1.5" />
              {t('templates')}
            </Button>
          )}

          {/* New Button */}
          <Button
            onClick={onNew}
            variant="outline"
            size="sm"
            aria-label={tMain('newPlan')}
            className="whitespace-nowrap"
          >
            <FilePlus className="h-4 w-4 mr-1.5" />
            {tMain('newPlan')}
          </Button>

          {/* Save Button */}
          <Button onClick={onSave} variant="default" size="sm" className="whitespace-nowrap">
            {tMain('savePlan')}
          </Button>

          {/* Settings Button */}
          <Button
            onClick={onSettingsClick}
            variant="outline"
            size="icon"
            className="h-9 w-9"
            aria-label={t('settings')}
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
