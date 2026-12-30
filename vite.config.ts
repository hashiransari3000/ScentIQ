import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1' },
  define: {
    'import.meta.env.VITE_AMPLIFY_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL || ''),
    'import.meta.env.VITE_AMPLIFY_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || ''),
  },
})
