import type { MetadataRoute } from 'next'

/** Lets the site be added to the home screen and open without the browser's bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Imobiliária 3D',
    short_name: 'Imobiliária 3D',
    description: 'Plantas em 2D, humanizada e 3D.',
    lang: 'pt-BR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fafafa',
    theme_color: '#fafafa',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  }
}
