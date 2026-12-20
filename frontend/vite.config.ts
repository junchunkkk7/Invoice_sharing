import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  base: '/static/vue/',
  plugins: [
    vue(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: '../static/vue',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/login': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        bypass: (request) => request.method === 'GET' ? request.url : undefined,
      },
      '/register': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        bypass: (request) => request.method === 'GET' ? request.url : undefined,
      },
      // 退出登录与修改密码是整页表单 POST，开发模式下也要转发给 Flask
      '/logout': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/change-password': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
})
