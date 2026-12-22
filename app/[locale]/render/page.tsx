import { setRequestLocale } from 'next-intl/server'
import { RealisticRender } from '@/components/render3d/RealisticRender'

export default async function RenderPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <RealisticRender />
}
