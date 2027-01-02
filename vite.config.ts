import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The preview picture of a shared link needs a full address. On Vercel the build is told which domain
// is the main one, so the picture follows when the site moves to a domain of its own.
const site = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'sd-playgrond.vercel.app'}`

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    { name: 'site-address', transformIndexHtml: html => html.replaceAll('%SITE%', site) },
  ],
})
