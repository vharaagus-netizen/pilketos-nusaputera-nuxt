// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-03-01',
  devtools: { enabled: false },

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
    vue: {
      template: {},
    },
  },

  hooks: {
    'vite:extendConfig'(config, { isServer }) {
      if (isServer) {
        if (config.server) {
          // Work around Nuxt 3.17 + Vite 6 + vite-node on Windows rejecting /node_modules/... SSR module URLs with 403
          config.server.fs = {
            ...config.server.fs,
            strict: false,
          }
        }
        if (config.vue?.template) {
          // Work around Nuxt 3.17 dev vite-node /resolve returning 400 for decoded virtual:public?... queries
          config.vue.template.transformAssetUrls = {
            includeAbsolute: false,
          }
        }
      }
    },
  },

  runtimeConfig: {
    googleSpreadsheetId: process.env.GOOGLE_SPREADSHEET_ID || '',
    googleDriveFolderId: process.env.GOOGLE_DRIVE_FOLDER_ID || '',
    googleDriveBridgeUrl: process.env.GOOGLE_DRIVE_UPLOAD_BRIDGE_URL || '',
    googleDriveBridgeSecret: process.env.GOOGLE_DRIVE_UPLOAD_BRIDGE_SECRET || '',
    googleServiceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
    googlePrivateKey: process.env.GOOGLE_PRIVATE_KEY || '',
    authSessionSecret: process.env.AUTH_SESSION_SECRET || '',
    public: {
      appName: process.env.NUXT_PUBLIC_APP_NAME || 'PILKETOS SMA Nusaputera Semarang',
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'id' },
      title: 'E-Voting OSIS - SMA Nusaputera Semarang',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap',
        },
      ],
      script: [
        {
          innerHTML:
            "try{if(localStorage.getItem('theme')==='dark'||(!('theme' in localStorage)&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}else{document.documentElement.classList.remove('dark')}}catch(e){}",
          tagPosition: 'head',
        },
      ],
    },
  },

  routeRules: {
    '/paslon/login': { redirect: '/kandidat/login' },
    '/kandidat': { redirect: '/kandidat/dashboard' },
    '/paslon': { redirect: '/kandidat/dashboard' },
    '/login': { redirect: '/admin/login' },
  },
})
