'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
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
import { VideoExport } from './video/VideoExport'
import { TextureSelector } from './TextureSelector'
import { SaveFloorplanDialog } from './SaveFloorplanDialog'
import { TemplatesDialog } from './TemplatesDialog'
import { PropertyStartSheet } from './PropertyStartSheet'
import { TouchHelp } from './TouchHelp'
import { AppFooter } from './AppFooter'
import { ControlsHelp } from './ControlsHelp'
import DefaultFloorplan from '@blueprint3d/templates/default.json'
import { blueprintStorage } from '@/services/storage'
import { APARTMENT_TEMPLATES, type ApartmentTemplate } from '@/lib/apartment-templates'

import { Blueprint3d } from '@blueprint3d/blueprint3d'
import {
  DEFAULT_HUMANIZED_OPTIONS,
  floorplannerModes,
  type HumanizedRenderOptions
} from '@blueprint3d/floorplanner/floorplanner_view'
import {
  classifyRoomZone,
  findRoomLabel,
  isPointInPolygon,
  usableRoomAreaM2,
  type HumanizedRoomZone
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
  const [linkedTemplate, setLinkedTemplate] = useState<ApartmentTemplate | null>(null)
  const [humanizedOptions, setHumanizedOptions] = useState<HumanizedRenderOptions>({
    ...DEFAULT_HUMANIZED_OPTIONS
  })
  const [humanizedPanelOpen, setHumanizedPanelOpen] = useState(false)
  const [humanizedMetrics, setHumanizedMetrics] = useState<{
    roomCount: number
    totalAreaM2: number
  }>({
    roomCount: 0,
    totalAreaM2: 0,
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
      // a link can open a ready-made plan straight in 3D: ?modelo=<id>
      const linked = APARTMENT_TEMPLATES.find(
        (template) => template.id === new URLSearchParams(window.location.search).get('modelo')
      )
      if (linked) {
        setLinkedTemplate(linked)
        return
      }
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

  const openedLinkRef = useRef(false)
  useEffect(() => {
    if (!linkedTemplate || openedLinkRef.current) return
    openedLinkRef.current = true
    handleTemplateSelect(linkedTemplate, true)
  }, [linkedTemplate, handleTemplateSelect])

  const getThree = useCallback(() => blueprint3dRef.current?.three ?? null, [])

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

  const recomputeHumanizedInsights = useCallback(() => {
    const bp = blueprint3dRef.current
    if (!bp) return
    const rooms = bp.model.floorplan.getRooms()
    setHumanizedMetrics({
      roomCount: rooms.length,
      totalAreaM2: rooms.reduce((sum, room) => sum + usableRoomAreaM2(room), 0)
    })
  }, [])

  const handleHumanizedToggle = useCallback(() => {
    const nextEnabled = !humanizedOptions.enabled
    const nextOpts: HumanizedRenderOptions = {
      ...humanizedOptions,
      enabled: nextEnabled
    }
    setHumanizedOptions(nextOpts)
    blueprint3dRef.current?.floorplanner?.setHumanizedOptions(nextOpts)
    if (nextEnabled) {
      recomputeHumanizedInsights()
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
      recomputeHumanizedInsights()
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

      // the drawer also opens from the 2D view, now that the footer stays there
      if (viewMode !== '3d') handleViewChange('3d')
      blueprint3dRef.current.model.scene.addItem(parseInt(item.type), item.model, metadata)
      setActiveTab('edit')
    },
    [tItems, viewMode, handleViewChange]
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

  // header and footer are part of the column, so the plan always sits between them
  return (
    <div className="relative flex h-full w-full flex-col">
      {/* Top Navigation Bar */}
      {!isFullscreen && (
        <div data-testid="app-header" className="relative z-40 shrink-0 bg-background pt-[env(safe-area-inset-top)]">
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
            humanizedEnabled={humanizedOptions.enabled}
            onHumanizedToggle={handleHumanizedToggle}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div ref={contentRef} data-testid="app-content" className="relative min-h-0 w-full flex-1 overflow-hidden">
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
                handleViewChange('3d')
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
                  humanizedEnabled={humanizedOptions.enabled}
                  onHumanizedToggle={handleHumanizedToggle}
                />
                {humanizedOptions.enabled && (
                  <HumanizedPanel
                    open={humanizedPanelOpen}
                    onOpenChange={setHumanizedPanelOpen}
                    options={humanizedOptions}
                    onOptionsChange={handleHumanizedOptionsChange}
                    roomCount={humanizedMetrics.roomCount}
                    totalAreaM2={humanizedMetrics.totalAreaM2}
                    isMobile={isMobile}
                    onExportPng={handleExportHumanizedPng}
                  />
                )}
                {floorplannerMode === 'draw' && !isMobile && !humanizedOptions.enabled && (
                  <div className="absolute left-5 bottom-5 bg-black/50 text-primary-foreground px-2.5 py-1.5 rounded text-sm">
                    {tFloorplanner('escHint')}
                  </div>
                )}
                {(floorplannerMode === 'draw' || floorplannerMode === 'delete') && isMobile && (
                  <div className="absolute left-1/2 -translate-x-1/2 top-3 z-30 pointer-events-none bg-background/90 backdrop-blur-sm border border-border text-foreground px-3 py-1 rounded-full text-xs font-medium shadow-sm whitespace-nowrap">
                    {floorplannerMode === 'draw'
                      ? 'Toque para marcar pontos da parede'
                      : 'Toque em uma parede para excluir'}
                  </div>
                )}
                <ControlsHelp viewMode="2d" />
              </>
            )}
          </div>

          {/* Video of the 3D model */}
          {viewMode === '3d' && activeTab === 'edit' && !selectedItem && !textureType && !isFullscreen && (
            <VideoExport
              three={getThree}
              planName={currentBlueprint?.name || activeTemplate?.title}
              disabled={itemsLoading > 0}
            />
          )}

          {/* Context Menu */}
          {selectedItem && !textureType && !isFullscreen && (
            <div
              className={
                isMobile
                  ? 'absolute bottom-3 left-3 right-3 z-[45]'
                  : 'absolute right-4 top-3 z-[70]'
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
                  ? 'absolute bottom-3 left-3 right-3 z-[45]'
                  : 'absolute right-4 top-3 z-[70]'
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
                  ? 'absolute bottom-3 left-3 right-3 z-[45]'
                  : 'absolute right-4 top-3 z-[70]'
              }
            >
              <BedSizeInput onSizeChange={onBedSizeChange} />
            </div>
          )}
        </div>
      </div>

      {/* Footer: tabs on phones, plan name and connection state on wider screens */}
      {!isFullscreen &&
        (isMobile ? (
          <MobileBottomNav activeTab={activeTab} onTabChange={handleTabChange} />
        ) : (
          <AppFooter planName={currentBlueprint?.name || activeTemplate?.title} />
        ))}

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
