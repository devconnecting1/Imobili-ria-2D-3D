'use client'

import { useEffect } from 'react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'

/** The version the active worker was built from; empty when it cannot tell. */
function workerVersion(): Promise<string> {
  return new Promise((resolve) => {
    const worker = navigator.serviceWorker.controller
    if (!worker) return resolve('')
    const channel = new MessageChannel()
    const timer = setTimeout(() => resolve(''), 2000)
    channel.port1.onmessage = (event) => {
      clearTimeout(timer)
      resolve(String(event.data ?? ''))
    }
    worker.postMessage({ type: 'app-version' }, [channel.port2])
  })
}

/** Installs the service worker (public/sw.js) and tells what it is doing. */
export function OfflineSupport() {
  const t = useTranslations('BluePrint.offline')

  useEffect(() => {
    const offline = () => toast.info(t('offline'), { id: 'connection' })
    const online = () => toast.success(t('online'), { id: 'connection' })
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    return () => {
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
    }
  }, [t])

  useEffect(() => {
    // the worker only exists in a production build
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return

    const container = navigator.serviceWorker
    const firstVisit = !container.controller
    let registration: ServiceWorkerRegistration | undefined

    const onControllerChange = async () => {
      if (firstVisit) return
      const version = await workerVersion()
      // a page loaded from the network may already be the new one
      if (version && version === process.env.NEXT_PUBLIC_APP_VERSION) return
      toast(t('updated'), {
        id: 'app-update',
        duration: Infinity,
        // never reload by itself: an unsaved plan would be lost
        action: { label: t('reload'), onClick: () => window.location.reload() }
      })
    }
    // an installed app can stay open for days: look again when it comes back
    const lookForUpdate = () => {
      if (document.visibilityState === 'visible') registration?.update().catch(() => {})
    }

    container.addEventListener('controllerchange', onControllerChange)
    document.addEventListener('visibilitychange', lookForUpdate)
    container
      .register('/sw.js', { updateViaCache: 'none' })
      .then((result) => {
        registration = result
        if (firstVisit) {
          container.ready.then(() => toast.success(t('ready'), { id: 'offline-ready' }))
        }
      })
      .catch((error) => console.warn('[OfflineSupport] no offline copy:', error))
    // asks the browser not to clear the saved plans when space runs low
    navigator.storage?.persist?.().catch(() => {})

    return () => {
      container.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('visibilitychange', lookForUpdate)
    }
  }, [t])

  return null
}
