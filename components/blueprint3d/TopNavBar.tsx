'use client'

import { Settings, FilePlus, LayoutTemplate, Sparkles } from 'lucide-react'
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
  humanizedEnabled?: boolean
  onHumanizedToggle?: () => void
}

/** The header: the same solid bar in the 2D, humanized, 3D and projects views. */
export function TopNavBar({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeChange,
  onSettingsClick,
  onSave,
  onNew,
  onTemplatesClick,
  currentBlueprintName,
  humanizedEnabled = false,
  onHumanizedToggle
}: TopNavBarProps) {
  const t = useTranslations('BluePrint.sidebar')
  const tMain = useTranslations('BluePrint.mainControls')
  const tView = useTranslations('BluePrint.viewToggle')
  const tFloorplanner = useTranslations('BluePrint.floorplanner')
  const isMobile = useIsMobile()

  const tabs = [
    { id: 'projects' as const, label: t('projects') },
    { id: 'edit' as const, label: t('edit') },
    { id: 'items' as const, label: t('addItems') }
  ]

  const viewSwitch = (
    <>
      <span
        className={cn(
          'font-medium transition-colors',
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
          'font-medium transition-colors',
          viewMode === '3d' ? 'text-foreground' : 'text-muted-foreground'
        )}
      >
        3D
      </span>
    </>
  )

  if (isMobile) {
    const is2DEdit = activeTab === 'edit' && viewMode === '2d'

    return (
      <header className="h-12 w-full flex items-center justify-between px-2 gap-1.5 bg-background border-b border-border">
        {/* Left: 2D/3D switch when editing/adding items, or section label on Projects */}
        {activeTab !== 'projects' ? (
          <div className="flex items-center gap-1 px-2 h-9 rounded-full border border-border/60 text-xs shrink-0">
            {viewSwitch}
          </div>
        ) : (
          <h1 className="min-w-0 text-base font-semibold text-foreground truncate px-1">
            {currentBlueprintName || t('projects')}
          </h1>
        )}

        <div className="flex items-center gap-1 shrink-0">
          {is2DEdit && onHumanizedToggle && (
            <Button
              size="icon"
              variant={humanizedEnabled ? 'default' : 'outline'}
              onClick={onHumanizedToggle}
              aria-pressed={humanizedEnabled}
              aria-label={
                humanizedEnabled
                  ? tFloorplanner('humanizedDisable')
                  : tFloorplanner('humanizedEnable')
              }
              title={tFloorplanner('humanized')}
              className={cn(
                'h-9 w-9',
                humanizedEnabled && 'bg-[#3b3d42] text-white border-[#2a2c30] hover:bg-[#2a2c30]'
              )}
            >
              <Sparkles className="h-4 w-4" />
            </Button>
          )}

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
            aria-label={tMain('savePlan')}
            className="h-9 px-2.5 text-xs font-medium whitespace-nowrap"
          >
            {tMain('save')}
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
      </header>
    )
  }

  return (
    <header className="relative flex h-14 w-full items-center justify-between px-4 bg-background border-b border-border">
      {/* Left: Tabs */}
      <div className="flex items-center gap-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              'rounded-md font-medium transition-colors px-2.5 lg:px-4 py-2 text-sm whitespace-nowrap',
              activeTab === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Center: 2D/3D Switch - Absolutely centered */}
      {activeTab === 'edit' && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center rounded-full border border-border/50 gap-2 lg:gap-3 px-3 lg:px-4 py-2 text-sm">
          {viewSwitch}
        </div>
      )}

      {/* Right: Tools (labels appear when there is room for them) */}
      <div className="flex items-center gap-2">
        {onTemplatesClick && (
          <Button
            onClick={onTemplatesClick}
            variant="outline"
            size="sm"
            aria-label={t('templates')}
            className="whitespace-nowrap"
          >
            <LayoutTemplate className="h-4 w-4 lg:mr-1.5" />
            <span className="hidden lg:inline">{t('templates')}</span>
          </Button>
        )}

        <Button
          onClick={onNew}
          variant="outline"
          size="sm"
          aria-label={tMain('newPlan')}
          className="whitespace-nowrap"
        >
          <FilePlus className="h-4 w-4 lg:mr-1.5" />
          <span className="hidden lg:inline">{tMain('newPlan')}</span>
        </Button>

        <Button
          onClick={onSave}
          variant="default"
          size="sm"
          aria-label={tMain('savePlan')}
          className="whitespace-nowrap"
        >
          <span className="lg:hidden">{tMain('save')}</span>
          <span className="hidden lg:inline">{tMain('savePlan')}</span>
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
    </header>
  )
}
