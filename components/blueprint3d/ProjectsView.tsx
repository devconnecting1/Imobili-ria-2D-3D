'use client'

import { RoomType } from '@blueprint3d/types/room_types'
import { MyFloorplans } from './MyFloorplans'

interface ProjectsViewProps {
  onBlueprintLoad: (layoutData: string, roomType: RoomType, id?: string, name?: string) => void
}

export function ProjectsView({ onBlueprintLoad }: ProjectsViewProps) {

  return (
    <div className="h-full w-full bg-card overflow-hidden flex flex-col">
      {/* Top spacer matching fixed header height */}
      <div className="h-14 shrink-0 border-b border-border/60" />

      {/* Blueprint List */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-4 pb-24 md:pb-6">
        <MyFloorplans
          onLoadFloorplan={(data, roomType, id, name) =>
            onBlueprintLoad(data, roomType ?? RoomType.BEDROOM, id, name)
          }
        />
      </div>
    </div>
  )
}
