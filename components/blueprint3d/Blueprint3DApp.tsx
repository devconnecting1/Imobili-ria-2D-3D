'use client'

import dynamic from 'next/dynamic'
import type { Blueprint3DAppConfig } from './Blueprint3DAppBase'

const Blueprint3DAppBase = dynamic(
  () => import('./Blueprint3DAppBase').then((mod) => mod.Blueprint3DAppBase),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-background" />
  }
)

interface Blueprint3DAppProps {
  config?: Blueprint3DAppConfig
}

export function Blueprint3DApp({ config }: Blueprint3DAppProps) {
  return <Blueprint3DAppBase config={config} />
}

export default Blueprint3DApp
