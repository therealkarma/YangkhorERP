import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // listen on the network too, so phones can open the QR check-in page
    host: true,
  },
})