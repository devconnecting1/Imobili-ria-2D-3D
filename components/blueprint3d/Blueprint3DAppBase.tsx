'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { toast } from 'sonner'
import { useLocale, useTranslations } from 'next-intl'
import { TopNavBar } from './TopNavBar'
import { MobileBottomNav } from './MobileBottomNav'
import { ItemsDrawer } from './ItemsDrawer'
import { ProjectsView } from './ProjectsView'
import { SettingsDialog } from './SettingsDialog'
import { useIsMobile } from '@/hooks/use-media-query'
import { ContextMenu } from './ContextMenu'
import { BedSizeInput } from './BedSizeInput'
import { FloorplannerControls } from './FloorplannerControls'
import { HumanizedPanel } from './HumanizedPanel'
import { RENDER_PLAN_KEY } from '@/lib/render-plan-key'
import { TextureSelector } from './TextureSelector'
import { SaveFloorplanDialog } from './SaveFloorplanDialog'
import { TemplatesDialog } from './TemplatesDialog'
import { PropertyStartSheet } from './PropertyStartSheet'
import { TouchHelp } from './TouchHelp'
import { ControlsHelp } from './ControlsHelp'
import DefaultFloorplan from '@blueprint3d/templates/default.json'
import { blueprintStorage } from '@/services/storage'
import type { ApartmentTemplate } from '@/lib/apartment-templates'

import { Blueprint3d } from '@blueprint3d/blueprint3d'
import {
  DEFAULT_HUMANIZED_OPTIONS,
  floorplannerModes,
  type HumanizedRenderOptions
} from '@blueprint3d/floorplanner/floorplanner_view'
import {
  buildHumanizedRecommendations,
  classifyRoomZone,
  findRoomLabel,
  isPointInPolygon,
  polygonAreaM2,
  type HumanizedRecommendation,
  type HumanizedRoomZone,
  type RoomInputForHumanized
} from '@blueprint3d/floorplanner/humanized_style'
import { getFurnitureDefinition } from '@blueprint3d/loaders/furniture_catalog'
import { Configuration, configDimUnit } from '@blueprint3d/core/configuration'
import type { Item } from '@blueprint3d/items/item'
import type { HalfEdge } from '@blueprint3d/model/half_edge'
import type { Room } from '@blueprint3d/model/room'
import { Blueprint3DModes, type Blueprint3DMode } from '@blueprint3d/config/modes'
import { RoomType } from '@blueprint3d/types/room_types'

export interface Blueprint3DAppConfig {
  enableWheelZoom?: boolean | (() => boolean)
  mode?: Blueprint3DMode
  onBlueprint3DReady?: (blueprint3d: Blueprint3d) => void
  onBedSizeChange?: (width: number, length: number) => void
  isLanguageOption?: boolean
  openMyFloorplans?: boolean
  isFullscreen?: boolean
  onFullscreenToggle?: () => void
  onViewModeChange?: (mode: '2d' | '3d') => void
  renderOverlay?: () => React.ReactNode
  alwaysSpin?: boolean
}

interface Blueprint3DAppBaseProps {
  config?: Blueprint3DAppConfig
}

export function Blueprint3DAppBase({ config = {} }: Blueprint3DAppBaseProps) {
  const {
    enableWheelZoom = true,
    mode = Blueprint3DModes.BEDROOM,
    onBlueprint3DReady,
    onBedSizeChange,
    isLanguageOption = false,
    openMyFloorplans = false,
    isFullscreen = false,
    onViewModeChange,
    renderOverlay,
    alwaysSpin = false
  } = config

  const locale = useLocale()
  const t = useTranslations('BluePrint.saveDialog')
  const tItems = useTranslations('BluePrint.items')
  const tFloorplanner = useTranslations('BluePrint.floorplanner')
  const tTexture = useTranslations('BluePrint.textureSelector')
  const tMyFloorplans = useTranslations('BluePrint.myFloorplans')
  const isMobile = useIsMobile()

  const contentRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<HTMLDivElement>(null)
  const floorplannerCanvasRef = useRef<HTMLCanvasElement>(null)
  const blueprint3dRef = useRef<Blueprint3d | null>(null)
  const loadingToastsRef = useRef<Array<{ toastId: string | number; itemName: string }>>([])
  const needsCameraRecenterRef = useRef(false)

  const [activeTab, setActiveTab] = useState<'projects' | 'edit' | 'items'>(
    openMyFloorplans ? 'projects' : 'edit'
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState<Item | null>(null)
  const [floorplannerMode, setFloorplannerMode] = useState<'move' | 'draw' | 'delete'>('move')
  const [textureType, setTextureType] = useState<'floor' | 'wall' | null>(null)
  const [currentTarget, setCurrentTarget] = useState<HalfEdge | Room | null>(null)
  const [selectedRoomInfo, setSelectedRoomInfo] = useState<{
    label?: string
    zone: HumanizedRoomZone
  }>({ zone: 'default' })
  const [selectedTextureUrl, setSelectedTextureUrl] = useState<string | undefined>(undefined)
  const [itemsLoading, setItemsLoading] = useState(0)
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d')
  const [saveDialogOpen, setSaveDialogOpen] = useState(false)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [startSheetOpen, setStartSheetOpen] = useState(false)
  const [activeTemplate, setActiveTemplate] = useState<ApartmentTemplate | null>(null)
  const [humanizedOptions, setHumanizedOptions] = useState<HumanizedRenderOptions>({
    ...DEFAULT_HUMANIZED_OPTIONS
  })
  const [humanizedPanelOpen, setHumanizedPanelOpen] = useState(false)
  const [humanizedMetrics, setHumanizedMetrics] = useState<{
    roomCount: number
    totalAreaM2: number
    recommendations: HumanizedRecommendation[]
  }>({
    roomCount: 0,
    totalAreaM2: 0,
    recommendations: []
  })

  const [currentBlueprint, setCurrentBlueprint] = useState<{
    id: string
    name: string
    roomType: RoomType
  } | null>(null)

  const [currentMode, setCurrentMode] = useState<Blueprint3DMode>(mode)

  const getWheelZoomEnabled = useCallback(() => {
    if (typeof enableWheelZoom === 'function') {
      return enableWheelZoom()
    }
    return enableWheelZoom
  }, [enableWheelZoom])

  // Initialize Blueprint3d
  useEffect(() => {
    if (!viewerRef.current || blueprint3dRef.current) return

    const savedUnit = localStorage.getItem('dimensionUnit')
    if (savedUnit) {
      Configuration.setValue(configDimUnit, savedUnit)
    }

    const opts = {
      floorplannerElement: 'floorplanner-canvas',
      threeElement: '#viewer',
      textureDir: '/models/textures/',
      widget: false,
      enableWheelZoom: getWheelZoomEnabled(),
      alwaysSpin
    }

    const blueprint3d = new Blueprint3d(opts)
    blueprint3dRef.current = blueprint3d

    if (onBlueprint3DReady) {
      onBlueprint3DReady(blueprint3d)
    }

    blueprint3d.three.itemSelectedCallbacks.add((item) => {
      setSelectedItem(item)
      setTextureType(null)
    })

    blueprint3d.three.itemUnselectedCallbacks.add(() => {
      setSelectedItem(null)
    })

    blueprint3d.three.wallClicked.add((halfEdge) => {
      setCurrentTarget(halfEdge)
      setTextureType('wall')
      setSelectedTextureUrl(halfEdge.getTexture?.().url)
      setSelectedItem(null)
    })

    blueprint3d.three.floorClicked.add((room) => {
      setCurrentTarget(room)
      setTextureType('floor')
      setSelectedTextureUrl(room.getTexture?.().url)
      const poly = room.corners.map((c) => ({ x: c.x, y: c.y }))
      const labels = blueprint3d.model.floorplan.getRoomLabels()
      const matchedLabel = findRoomLabel(poly, labels)
      const symbols = blueprint3d.model.scene
        .getItems()
        .filter((item) => {
          const itemType = item.metadata?.itemType
          return itemType !== 3 && itemType !== 7 && itemType !== 2
        })
        .filter((item) => isPointInPolygon({ x: item.position.x, y: item.position.z }, poly))
        .map((item) => getFurnitureDefinition(item.metadata?.modelUrl)?.symbol2D)
        .filter((sym): sym is NonNullable<typeof sym> => Boolean(sym))
      setSelectedRoomInfo({
        label: matchedLabel?.name,
        zone: classifyRoomZone(matchedLabel?.name, symbols)
      })
      setSelectedItem(null)
    })

    blueprint3d.three.nothingClicked.add(() => {
      setTextureType(null)
      setCurrentTarget(null)
      setSelectedTextureUrl(undefined)
    })

    blueprint3d.model.scene.itemLoadingCallbacks.add(() => {
      setItemsLoading((prev) => prev + 1)
    })

    blueprint3d.model.scene.itemLoadedCallbacks.add((item) => {
      setItemsLoading((prev) => prev - 1)
      const loadingToasts = loadingToastsRef.current
      if (loadingToasts.length > 0) {
        const { toastId, itemName } = loadingToasts.shift()!
        toast.success(tItems('loadedSuccess', { name: itemName }), { id: toastId })
      }
    })

    blueprint3d.floorplanner?.addModeResetCallback((fpMode) => {
      if (fpMode === floorplannerModes.DRAW) {
        setFloorplannerMode('draw')
      } else if (fpMode === floorplannerModes.DELETE) {
        setFloorplannerMode('delete')
      } else {
        setFloorplannerMode('move')
      }
    })

    blueprint3d.model.scene.itemLoadErrorCallbacks.add(() => {
      setItemsLoading((prev) => prev - 1)
      const loadingToasts = loadingToastsRef.current
      if (loadingToasts.length > 0) {
        const { toastId, itemName } = loadingToasts.shift()!
        toast.error(tItems('loadError', { name: itemName }), { id: toastId })
      }
    })

    // Load floorplan from IndexedDB or use default
    const loadInitialFloorplan = async () => {
      try {
        const { blueprintTemplateDB } = await import('@blueprint3d/indexdb/blueprint-template')
        const savedTemplate = await blueprintTemplateDB.getTemplate()

        if (savedTemplate) {
          blueprint3d.model.loadSerialized(JSON.stringify(savedTemplate))
          return
        }

        const { getModeConfig } = await import('@blueprint3d/config/modes')
        const modeConfig = getModeConfig(mode)
        blueprint3d.model.loadSerialized(JSON.stringify(modeConfig.defaultTemplate))

        const params = new URLSearchParams(window.location.search)
        const skipWelcome =
          params.get('autostart') === '1' ||
          window.sessionStorage.getItem('startSheetDismissed') === '1'
        if (!skipWelcome && !openMyFloorplans) {
          setStartSheetOpen(true)
        }
      } catch (error) {
        console.error('[Blueprint3DAppBase] Error loading template:', error)
        blueprint3d.model.loadSerialized(JSON.stringify(DefaultFloorplan))
      }
    }

    loadInitialFloorplan()

    return () => {
      // Cleanup if needed
    }
  }, [getWheelZoomEnabled, tItems, mode, onBlueprint3DReady, openMyFloorplans])

  // Update wheel zoom setting when it changes
  useEffect(() => {
    if (blueprint3dRef.current) {
      blueprint3dRef.current.three.controls.enableWheelZoom = getWheelZoomEnabled()
    }
  }, [getWheelZoomEnabled])

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (blueprint3dRef.current && activeTab === 'edit') {
        if (viewMode === '3d') {
          blueprint3dRef.current.three.updateWindowSize()
        } else {
          blueprint3dRef.current.floorplanner?.resizeView()
        }
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [activeTab, viewMode])

  // Handle resize with ResizeObserver for accurate sizing
  useEffect(() => {
    if (!contentRef.current || !blueprint3dRef.current) return

    const resizeObserver = new ResizeObserver(() => {
      if (!blueprint3dRef.current || activeTab !== 'edit') return
      if (viewMode === '3d') {
        blueprint3dRef.current.three.updateWindowSize()
      } else {
        blueprint3dRef.current.floorplanner?.resizeView()
      }
    })

    resizeObserver.observe(contentRef.current)
    return () => resizeObserver.disconnect()
  }, [activeTab, viewMode])

  const handleViewChange = useCallback(
    (mode: '2d' | '3d', nextFloorplannerMode?: 'move' | 'draw' | 'delete') => {
      if (!blueprint3dRef.current) return
      blueprint3dRef.current.three.setViewMode(mode)
      setViewMode(mode)
      onViewModeChange?.(mode)

      if (mode === '2d') {
        setTextureType(null)
        setCurrentTarget(null)
        setSelectedTextureUrl(undefined)
        setSelectedItem(null)
        const modeMap = {
          move: floorplannerModes.MOVE,
          draw: floorplannerModes.DRAW,
          delete: floorplannerModes.DELETE
        }
        if (nextFloorplannerMode) {
          setFloorplannerMode(nextFloorplannerMode)
        }
        setTimeout(() => {
          if (blueprint3dRef.current?.floorplanner) {
            const fp = blueprint3dRef.current.floorplanner
            fp.reset(Boolean(nextFloorplannerMode))
            fp.resetOrigin()
            if (nextFloorplannerMode) {
              fp.setMode(modeMap[nextFloorplannerMode])
            }
          }
        }, 50)
      } else {
        setTimeout(() => {
          if (blueprint3dRef.current) {
            blueprint3dRef.current.model.floorplan.update()
            blueprint3dRef.current.three.updateWindowSize()
            if (needsCameraRecenterRef.current) {
              needsCameraRecenterRef.current = false
              blueprint3dRef.current.three.centerCamera()
            }
          }
        }, 50)
      }
    },
    [onViewModeChange]
  )

  const handleDeleteItem = useCallback(() => {
    if (selectedItem) {
      selectedItem.removeFromScene()
      setSelectedItem(null)
    }
  }, [selectedItem])

  const handleResizeItem = useCallback(
    (height: number, width: number, depth: number) => {
      if (selectedItem) selectedItem.resize(height, width, depth)
    },
    [selectedItem]
  )

  const handleFixedChange = useCallback(
    (fixed: boolean) => {
      if (selectedItem) selectedItem.setFixed(fixed)
    },
    [selectedItem]
  )

  // Generate top-down thumbnail
  const generateTopDownThumbnail = useCallback((): string => {
    if (!blueprint3dRef.current) return ''

    const three = blueprint3dRef.current.three
    const camera = three.camera
    const controls = three.controls
    const renderer = three.renderer

    const savedPosition = camera.position.clone()
    const savedTarget = controls.target.clone()
    const savedRotation = camera.rotation.clone()
    const savedAspect = camera.aspect

    const currentCanvas = renderer.domElement
    const savedWidth = currentCanvas.width
    const savedHeight = currentCanvas.height

    const targetWidth = 1800
    const targetHeight = 1200

    try {
      renderer.setSize(targetWidth, targetHeight, false)
      camera.aspect = targetWidth / targetHeight
      camera.updateProjectionMatrix()

      const center = blueprint3dRef.current.model.floorplan.getCenter()
      const size = blueprint3dRef.current.model.floorplan.getSize()

      const targetAspect = 3 / 2
      const roomAspect = size.x / size.z
      const margin = 1.4

      let viewWidth: number, viewHeight: number
      if (roomAspect > targetAspect) {
        viewWidth = size.x * margin
        viewHeight = viewWidth / targetAspect
      } else {
        viewHeight = size.z * margin
        viewWidth = viewHeight * targetAspect
      }

      const fov = camera.fov * (Math.PI / 180)
      const distance = Math.max(viewWidth, viewHeight) / (2 * Math.tan(fov / 2))

      controls.target.set(center.x, 0, center.z)
      camera.position.set(center.x, distance, center.z)
      camera.lookAt(controls.target)
      camera.updateProjectionMatrix()
      controls.update()

      renderer.clear()
      renderer.render(three.scene.getScene(), camera)

      return currentCanvas.toDataURL('image/webp', 0.85)
    } finally {
      renderer.setSize(savedWidth, savedHeight, false)
      camera.aspect = savedAspect
      camera.position.copy(savedPosition)
      controls.target.copy(savedTarget)
      camera.rotation.copy(savedRotation)
      camera.updateProjectionMatrix()
      controls.update()

      renderer.clear()
      renderer.render(three.scene.getScene(), camera)
    }
  }, [])

  // Save: update existing or show dialog
  const handleSave = useCallback(async () => {
    if (currentBlueprint) {
      if (!blueprint3dRef.current) return
      const toastId = toast.loading(t('saving'))
      try {
        const data = blueprint3dRef.current.model.exportSerialized()
        const thumbnail = generateTopDownThumbnail()
        const layoutData = JSON.parse(data)
        await blueprintStorage.update(currentBlueprint.id, {
          name: currentBlueprint.name,
          layoutData,
          thumbnailBase64: thumbnail,
          roomType: currentBlueprint.roomType
        })
        toast.success(t('saveSuccess'), { id: toastId })
      } catch (error) {
        console.error('Failed to update floorplan:', error)
        toast.error(t('saveError'), { id: toastId })
      }
    } else {
      setSaveDialogOpen(true)
    }
  }, [currentBlueprint, generateTopDownThumbnail, t])

  const handleNew = useCallback(() => {
    setSaveDialogOpen(true)
  }, [])

  // Create new blueprint via dialog
  const handleSaveFloorplan = useCallback(
    async (name: string, roomType: RoomType) => {
      if (!blueprint3dRef.current) return
      const toastId = toast.loading(t('saving'))
      try {
        const data = blueprint3dRef.current.model.exportSerialized()
        const thumbnail = generateTopDownThumbnail()
        const layoutData = JSON.parse(data)
        const result = await blueprintStorage.create({
          name,
          layoutData,
          thumbnailBase64: thumbnail,
          roomType
        })
        setCurrentBlueprint({ id: result.id, name, roomType })
        toast.success(t('saveSuccess'), { id: toastId })
      } catch (error) {
        console.error('Failed to save floorplan:', error)
        toast.error(t('saveError'), { id: toastId })
      }
    },
    [generateTopDownThumbnail, t]
  )

  // Load from saved floorplan
  const handleLoadFloorplan = useCallback(
    (data: string, loadedMode?: RoomType, blueprintId?: string, blueprintName?: string) => {
      if (!blueprint3dRef.current) return
      blueprint3dRef.current.model.loadSerialized(data)
      setActiveTemplate(null)
      if (loadedMode) setCurrentMode(loadedMode as Blueprint3DMode)
      if (blueprintId && blueprintName) {
        setCurrentBlueprint({
          id: blueprintId,
          name: blueprintName,
          roomType: loadedMode || RoomType.BEDROOM
        })
      }
      setActiveTab('edit')
    },
    []
  )

  const handleTemplateSelect = useCallback(
    (template: ApartmentTemplate, switchTo3D = false) => {
      if (!blueprint3dRef.current) return
      const blueprint3d = blueprint3dRef.current

      blueprint3d.model.loadSerialized(JSON.stringify(template.data))
      setCurrentMode(template.roomType as Blueprint3DMode)
      // Reset currentBlueprint so saving creates a new copy instead of failing an update on a template ID
      setCurrentBlueprint(null)
      setActiveTemplate(template)
      setSelectedItem(null)
      setTextureType(null)
      setCurrentTarget(null)
      setActiveTab('edit')
      setTemplatesOpen(false)
      setStartSheetOpen(false)
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('startSheetDismissed', '1')
      }

      const targetView = switchTo3D ? '3d' : viewMode
      if (switchTo3D && viewMode !== '3d') {
        blueprint3d.three.setViewMode('3d')
        setViewMode('3d')
        onViewModeChange?.('3d')
      }

      setTimeout(() => {
        if (!blueprint3dRef.current) return
        if (targetView === '2d') {
          needsCameraRecenterRef.current = true
          blueprint3dRef.current.floorplanner?.reset()
          blueprint3dRef.current.floorplanner?.resetOrigin()
        } else {
          needsCameraRecenterRef.current = false
          blueprint3dRef.current.model.floorplan.update()
          blueprint3dRef.current.three.updateWindowSize()
          blueprint3dRef.current.three.centerCamera()
        }
      }, 60)

      toast.success(`Modelo "${template.title}" pronto para editar`)
    },
    [viewMode, onViewModeChange]
  )

  const handleStartBlank2D = useCallback(() => {
    setStartSheetOpen(false)
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('startSheetDismissed', '1')
    }
    setActiveTab('edit')
    handleViewChange('2d', 'draw')
  }, [handleViewChange])

  const handleUnitChange = useCallback(
    (unit: string) => {
      Configuration.setValue(configDimUnit, unit)
      if (blueprint3dRef.current && activeTab === 'edit' && viewMode === '2d') {
        blueprint3dRef.current.floorplanner?.reset()
      }
    },
    [activeTab, viewMode]
  )

  const handleTabChange = useCallback(
    (tab: 'projects' | 'edit' | 'items') => {
      setActiveTab(tab)
      setTextureType(null)

      if (blueprint3dRef.current && tab === 'edit') {
        blueprint3dRef.current.three.stopSpin()
        blueprint3dRef.current.three.getController().setSelectedObject(null)

        if (viewMode === '2d') {
          const canvas = floorplannerCanvasRef.current
          if (canvas) {
            const resizeObserver = new ResizeObserver(() => {
              if (blueprint3dRef.current && canvas.clientWidth > 0) {
                blueprint3dRef.current.floorplanner?.reset(true)
                blueprint3dRef.current.floorplanner?.resetOrigin()
                resizeObserver.disconnect()
              }
            })
            resizeObserver.observe(canvas)
          }
        } else {
          blueprint3dRef.current.model.floorplan.update()
          setTimeout(() => {
            if (blueprint3dRef.current) {
              blueprint3dRef.current.three.updateWindowSize()
            }
          }, 100)
        }
      }
    },
    [viewMode]
  )

  const handleFloorplannerModeChange = useCallback((mode: 'move' | 'draw' | 'delete') => {
    setFloorplannerMode(mode)
    if (!blueprint3dRef.current) return
    const modeMap = {
      move: floorplannerModes.MOVE,
      draw: floorplannerModes.DRAW,
      delete: floorplannerModes.DELETE
    }
    blueprint3dRef.current.floorplanner?.setMode(modeMap[mode])
  }, [])

  const handleFloorplannerDone = useCallback(() => {
    handleViewChange('3d')
  }, [handleViewChange])

  const recomputeHumanizedInsights = useCallback(
    (nextOpts?: HumanizedRenderOptions, templateOverride?: ApartmentTemplate | null) => {
      const bp = blueprint3dRef.current
      if (!bp) return
      const opts = nextOpts ?? humanizedOptions
      const tpl = templateOverride !== undefined ? templateOverride : activeTemplate
      const fp = bp.model.floorplan
      const items = bp.model.scene.getItems()
      const labels = fp.getRoomLabels()

      const floorItems = items.filter((item) => {
        const type = item.metadata?.itemType
        return type !== 3 && type !== 7 && type !== 2
      })
      const doorCount = items.filter((item) => item.metadata?.itemType === 7).length
      const windowCount = items.filter((item) => item.metadata?.itemType === 3).length

      const roomInputs: RoomInputForHumanized[] = fp.getRooms().map((room) => {
        const poly = room.corners.map((c) => ({ x: c.x, y: c.y }))
        const matchedLabel = findRoomLabel(poly, labels)
        const containedSymbols = floorItems
          .filter((item) => isPointInPolygon({ x: item.position.x, y: item.position.z }, poly))
          .map((item) => getFurnitureDefinition(item.metadata?.modelUrl)?.symbol2D)
          .filter((sym): sym is NonNullable<typeof sym> => Boolean(sym))
        return {
          corners: poly,
          areaM2: polygonAreaM2(poly),
          label: matchedLabel?.name,
          furnitureSymbols: containedSymbols
        }
      })

      const totalAreaM2 = roomInputs.reduce((sum, r) => sum + r.areaM2, 0)
      const recommendations = buildHumanizedRecommendations({
        rooms: roomInputs,
        doorCount,
        windowCount,
        furnitureCount: floorItems.length,
        showSunlight: opts.showSunlight,
        showDimensions: opts.showDimensions,
        templateRecommendations: tpl?.recommendations
      })

      setHumanizedMetrics({
        roomCount: roomInputs.length,
        totalAreaM2,
        recommendations
      })
    },
    [activeTemplate, humanizedOptions]
  )

  const handleHumanizedToggle = useCallback(() => {
    const nextEnabled = !humanizedOptions.enabled
    const nextOpts: HumanizedRenderOptions = {
      ...humanizedOptions,
      enabled: nextEnabled
    }
    setHumanizedOptions(nextOpts)
    blueprint3dRef.current?.floorplanner?.setHumanizedOptions(nextOpts)
    if (nextEnabled) {
      recomputeHumanizedInsights(nextOpts)
      toast.success(tFloorplanner('humanizedEnabledToast'))
    } else {
      setHumanizedPanelOpen(false)
    }
  }, [humanizedOptions, recomputeHumanizedInsights, tFloorplanner])

  const handleHumanizedOptionsChange = useCallback(
    (patch: Partial<HumanizedRenderOptions>) => {
      const nextOpts: HumanizedRenderOptions = { ...humanizedOptions, ...patch }
      setHumanizedOptions(nextOpts)
      blueprint3dRef.current?.floorplanner?.setHumanizedOptions(nextOpts)
      recomputeHumanizedInsights(nextOpts)
    },
    [humanizedOptions, recomputeHumanizedInsights]
  )

  const handleExportHumanizedPng = useCallback(() => {
    const fp = blueprint3dRef.current?.floorplanner
    if (!fp) return
    try {
      const dataUrl = fp.exportPngDataUrl()
      const a = document.createElement('a')
      const baseName = (currentBlueprint?.name || activeTemplate?.title || 'planta-humanizada')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      a.href = dataUrl
      a.download = `${baseName || 'planta'}-humanizada-2d.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      toast.success('Imagem PNG da planta humanizada baixada!')
    } catch (error) {
      console.error('[Blueprint3DAppBase] Failed to export humanized PNG:', error)
      toast.error('Não foi possível exportar a imagem PNG.')
    }
  }, [activeTemplate, currentBlueprint])

  const handleRealisticRender = useCallback(() => {
    const model = blueprint3dRef.current?.model
    if (!model) return
    // the new tab gets a copy of sessionStorage, and with it the plan on screen
    window.sessionStorage.setItem(RENDER_PLAN_KEY, model.exportSerialized())
    const prefix = locale === 'pt-BR' ? '' : `/${locale}`
    window.open(`${prefix}/render?origem=atual`, '_blank')
  }, [locale])

  useEffect(() => {
    if (viewMode === '2d' && humanizedOptions.enabled && itemsLoading === 0) {
      recomputeHumanizedInsights()
    }
  }, [viewMode, humanizedOptions.enabled, activeTemplate, itemsLoading, recomputeHumanizedInsights])

  useEffect(() => {
    if (humanizedPanelOpen && viewMode === '2d' && humanizedOptions.enabled) {
      recomputeHumanizedInsights()
    }
  }, [humanizedPanelOpen, viewMode, humanizedOptions.enabled, recomputeHumanizedInsights])

  const handleItemSelect = useCallback(
    (item: {
      name: string
      key: string
      model: string
      type: string
      description?: string
    }) => {
      if (!blueprint3dRef.current) return
      const translatedName = tItems(item.key)
      const toastId = toast.loading(tItems('loadingItem', { name: translatedName }))
      loadingToastsRef.current.push({ toastId, itemName: translatedName })

      const metadata = {
        itemName: item.name,
        itemKey: item.key,
        resizable: true,
        modelUrl: item.model,
        itemType: parseInt(item.type),
        description: item.description
      }

      blueprint3dRef.current.model.scene.addItem(parseInt(item.type), item.model, metadata)
      setActiveTab('edit')
      setViewMode('3d')
    },
    [tItems]
  )

  const handleTextureSelect = useCallback(
    (textureUrl: string, stretch: boolean, scale: number, textureName?: string) => {
      if (currentTarget) {
        currentTarget.setTexture(textureUrl, stretch, scale)
        blueprint3dRef.current?.three.needsUpdate()
        setSelectedTextureUrl(textureUrl)
        if (textureType === 'floor' && textureName) {
          toast.success(tTexture('appliedToast', { name: textureName }))
        }
      }
    },
    [currentTarget, textureType, tTexture]
  )

  const handleApplyFloorToAllRooms = useCallback(
    (textureUrl: string, stretch: boolean, scale: number, textureName?: string) => {
      const rooms = blueprint3dRef.current?.model.floorplan.getRooms() ?? []
      if (rooms.length === 0) return
      rooms.forEach((room) => room.setTexture(textureUrl, stretch, scale))
      blueprint3dRef.current?.three.needsUpdate()
      setSelectedTextureUrl(textureUrl)
      if (textureName) {
        toast.success(tTexture('appliedAllToast', { name: textureName }))
      }
    },
    [tTexture]
  )

  return (
    <div className="relative h-full w-full">
      {/* Top Navigation Bar */}
      {!isFullscreen && (
        <div className="absolute top-0 left-0 right-0 z-50">
          <TopNavBar
            activeTab={activeTab}
            onTabChange={handleTabChange}
            viewMode={viewMode}
            onViewModeChange={handleViewChange}
            onSettingsClick={() => setSettingsOpen(true)}
            onSave={handleSave}
            onNew={handleNew}
            onTemplatesClick={() => setTemplatesOpen(true)}
            currentBlueprintName={currentBlueprint?.name}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div ref={contentRef} className="h-full w-full relative overflow-hidden">
        <TouchHelp />

        {/* Projects View */}
        <div
          className="absolute inset-0"
          style={{ display: activeTab === 'projects' ? 'block' : 'none' }}
        >
          {activeTab === 'projects' && (
            <ProjectsView
              onBlueprintLoad={(layoutData, roomType, id, name) => {
                handleLoadFloorplan(layoutData, roomType, id, name)
                setActiveTab('edit')
                setViewMode('3d')
              }}
            />
          )}
        </div>

        {/* Edit View */}
        <div
          className="absolute inset-0"
          style={{ display: activeTab === 'edit' || activeTab === 'items' ? 'block' : 'none' }}
        >
          {/* 3D Viewer */}
          <div
            id="viewer"
            ref={viewerRef}
            className="absolute inset-0"
            style={{ display: viewMode === '3d' ? 'block' : 'none' }}
          >
            {viewMode === '3d' && (
              <>
                {!isFullscreen && <ControlsHelp viewMode="3d" />}
                {renderOverlay && renderOverlay()}

                {itemsLoading > 0 && (
                  <div id="loading-modal">
                    <div className="loading-content">
                      <p>
                        {tMyFloorplans('loading')}
                        <span className="loading-dots">
                          <span></span>
                          <span></span>
                          <span></span>
                        </span>
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 2D Floorplanner */}
          <div
            id="floorplanner"
            className="absolute inset-0"
            style={{ display: viewMode === '2d' ? 'block' : 'none' }}
          >
            <canvas
              id="floorplanner-canvas"
              ref={floorplannerCanvasRef}
              className="touch-none block"
            ></canvas>
            {viewMode === '2d' && !isFullscreen && (
              <>
                <FloorplannerControls
                  mode={floorplannerMode}
                  onModeChange={handleFloorplannerModeChange}
                  onDone={handleFloorplannerDone}
                  onTemplatesClick={() => setTemplatesOpen(true)}
                  humanizedEnabled={humanizedOptions.enabled}
                  onHumanizedToggle={handleHumanizedToggle}
                />
                {humanizedOptions.enabled && (
                  <HumanizedPanel
                    open={humanizedPanelOpen}
                    onOpenChange={setHumanizedPanelOpen}
                    options={humanizedOptions}
                    onOptionsChange={handleHumanizedOptionsChange}
                    recommendations={humanizedMetrics.recommendations}
                    roomCount={humanizedMetrics.roomCount}
                    totalAreaM2={humanizedMetrics.totalAreaM2}
                    isMobile={isMobile}
                    onExportPng={handleExportHumanizedPng}
                    onRealisticRender={handleRealisticRender}
                    onOpenTemplates={() => setTemplatesOpen(true)}
                    onOpenItems={() => setActiveTab('items')}
                  />
                )}
                {floorplannerMode === 'draw' && !isMobile && !humanizedOptions.enabled && (
                  <div className="absolute left-5 bottom-5 bg-black/50 text-primary-foreground px-2.5 py-1.5 rounded text-sm">
                    {tFloorplanner('escHint')}
                  </div>
                )}
                {(floorplannerMode === 'draw' || floorplannerMode === 'delete') && isMobile && (
                  <div className="fixed left-1/2 -translate-x-1/2 top-[4.25rem] z-30 pointer-events-none bg-background/90 backdrop-blur-sm border border-border text-foreground px-3 py-1 rounded-full text-xs font-medium shadow-sm whitespace-nowrap">
                    {floorplannerMode === 'draw'
                      ? 'Toque para marcar pontos da parede'
                      : 'Toque em uma parede para excluir'}
                  </div>
                )}
                <ControlsHelp viewMode="2d" />
              </>
            )}
          </div>

          {/* Context Menu */}
          {selectedItem && !textureType && !isFullscreen && (
            <div
              className={
                isMobile
                  ? 'fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-3 right-3 z-[45]'
                  : 'absolute right-4 top-20 z-[70]'
              }
            >
              <ContextMenu
                selectedItem={selectedItem}
                onDelete={handleDeleteItem}
                onResize={handleResizeItem}
                onFixedChange={handleFixedChange}
              />
            </div>
          )}

          {/* Texture Selector */}
          {textureType && !isFullscreen && (
            <div
              className={
                isMobile
                  ? 'fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-3 right-3 z-[45]'
                  : 'absolute right-4 top-20 z-[70]'
              }
            >
              <TextureSelector
                type={textureType}
                onTextureSelect={handleTextureSelect}
                onApplyToAllRooms={textureType === 'floor' ? handleApplyFloorToAllRooms : undefined}
                onClose={() => {
                  setTextureType(null)
                  setCurrentTarget(null)
                }}
                currentTextureUrl={selectedTextureUrl}
                roomLabel={selectedRoomInfo.label}
                roomZone={selectedRoomInfo.zone}
              />
            </div>
          )}

          {/* Bed Size Input for generator mode */}
          {mode === 'generator' && !selectedItem && !textureType && onBedSizeChange && !isFullscreen && (
            <div
              className={
                isMobile
                  ? 'fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-3 right-3 z-[45]'
                  : 'absolute right-4 top-20 z-[70]'
              }
            >
              <BedSizeInput onSizeChange={onBedSizeChange} />
            </div>
          )}
        </div>
      </div>

      {/* Current Blueprint Name indicator (desktop only; shown in top bar on mobile) */}
      {(currentBlueprint || activeTemplate) &&
        !isFullscreen &&
        activeTab !== 'projects' &&
        !isMobile &&
        !(viewMode === '2d' && humanizedOptions.enabled) && (
          <div className="absolute bottom-16 left-4 z-30 pointer-events-none">
            <span className="text-xs text-muted-foreground/80 bg-background/70 backdrop-blur-sm px-2.5 py-1 rounded-md border border-border/40">
              {currentBlueprint?.name || activeTemplate?.title}
            </span>
          </div>
        )}

      {/* Mobile Bottom Tab Bar (shown in 3D and Projects modes) */}
      {isMobile && !isFullscreen && !(activeTab === 'edit' && viewMode === '2d') && (
        <MobileBottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      )}

      {/* Items Drawer */}
      <ItemsDrawer
        isOpen={activeTab === 'items'}
        onClose={() => setActiveTab('edit')}
        onItemSelect={handleItemSelect}
      />

      {/* Settings Dialog */}
      <SettingsDialog
        isOpen={settingsOpen}
        onOpenChange={setSettingsOpen}
        onUnitChange={handleUnitChange}
        isLanguageOption={isLanguageOption}
      />

      {/* Save Floorplan Dialog */}
      <SaveFloorplanDialog
        open={saveDialogOpen}
        onOpenChange={setSaveDialogOpen}
        onSave={handleSaveFloorplan}
        defaultName={
          activeTemplate?.title || `Planta ${new Date().toLocaleDateString('pt-BR')}`
        }
        defaultRoomType={
          Object.values(RoomType).includes(currentMode as RoomType)
            ? (currentMode as RoomType)
            : RoomType.BEDROOM
        }
      />

      {/* Friendly Real Estate Welcome Sheet */}
      <PropertyStartSheet
        open={startSheetOpen}
        onOpenChange={(open) => {
          setStartSheetOpen(open)
          if (!open && typeof window !== 'undefined') {
            window.sessionStorage.setItem('startSheetDismissed', '1')
          }
        }}
        onSelectTemplate={(tpl) => handleTemplateSelect(tpl, true)}
        onStartBlank2D={handleStartBlank2D}
        onOpenCatalog={() => {
          setStartSheetOpen(false)
          if (typeof window !== 'undefined') {
            window.sessionStorage.setItem('startSheetDismissed', '1')
          }
          setTemplatesOpen(true)
        }}
      />

      {/* Templates Dialog */}
      <TemplatesDialog
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        onSelectTemplate={(tpl) => handleTemplateSelect(tpl, false)}
      />
    </div>
  )
}
