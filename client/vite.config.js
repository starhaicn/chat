import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/chat/',  // 部署在 /chat 子路径
  server: {
    port: 5173,
    host: true,  // 允许外部访问
    cors: true
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,  // OpenWrt 上不需要 sourcemap，节省空间
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          socketio: ['socket.io-client']
        }
      }
    }
  }
})
