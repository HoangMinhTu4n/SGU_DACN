import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {  
      '@': path.resolve(__dirname, './src')
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Dữ liệu emoji rất lớn: tách riêng để chunk chat không bị phình.
          if (id.includes('@emoji-mart/data')) return 'emoji-data';
        },
      },
    },
  },
})
