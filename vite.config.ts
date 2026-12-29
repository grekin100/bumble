import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['bumble-mark.svg'],
      manifest: {
        name: 'BUMBLE Music Workstation',
        short_name: 'BUMBLE',
        description: 'A touch-first music production workstation.',
        theme_color: '#090b12',
        background_color: '#090b12',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          { src: '/bumble-mark.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }
        ]
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,svg,woff2}']
      }
    })
  ]
})
