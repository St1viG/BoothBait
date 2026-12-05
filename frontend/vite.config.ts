import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Where the Go server listens. Set BACKEND_URL if it runs somewhere else.
const backendUrl = process.env.BACKEND_URL || 'http://localhost:8080'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Forwarded to the backend; everything else is served by Vite. changeOrigin
    // stays off so the backend gets a Host that matches the browser's Origin,
    // and can refuse cross-origin WebSocket connections.
    proxy: {
      '/api/': { target: backendUrl, ws: true },
      '^/health(\\?|$)': { target: backendUrl },
    },
  },
})
