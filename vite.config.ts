import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// 系解通 —— 构建配置
// base: './' 让构建产物可以放在任何子路径下（GitHub Pages / 静态托管）
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt', // 有新版本时提示用户更新，不打断做题
      injectRegister: null, // 由 src/components/UpdatePrompt.tsx 通过虚拟模块注册（可显示"发现新内容"提示）
      includeAssets: ['favicon.ico', 'icons/apple-touch-icon-180.png'],
      manifest: {
        name: '系解通',
        short_name: '系解通',
        description: '系统解剖学复习助手：刷题、知识点、口诀、打卡、番茄钟、遗忘曲线复习计划',
        lang: 'zh-CN',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FFFBF7',
        theme_color: '#A8E6CF',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,webp,svg,json,woff2}'],
        navigateFallback: 'index.html',
        // three.js 3D 模块单独成包（按需加载），允许它进入离线预缓存（默认上限 2MiB）
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // 3D 模型包不预缓存（避免安装体积大），首次查看后存入运行时缓存，之后离线也能看
        runtimeCaching: [
          {
            urlPattern: /\/models\/.*\.glb$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'anatomy-models',
              expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: { target: 'es2020' },
})
