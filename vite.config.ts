import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'


function figmaAssetResolver() {
  return {
    name: 'figma-asset-resolver',
    resolveId(id) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return path.resolve(__dirname, 'src/assets', filename)
      }
    },
  }
}

export default defineConfig({
  plugins: [
    {
      name: 'public-credential-check',
      configResolved({ env }) {
        for (const [name, value] of Object.entries(env)) {
          if (!name.startsWith('VITE_') || typeof value !== 'string' || !value) continue
          if (/SECRET|SERVICE_ROLE|PRIVATE_KEY|AUTH_TOKEN/i.test(name) ||
              /^(sb_secret_|gh[pousr]_|github_pat_|sk-|-----BEGIN .*PRIVATE KEY)/.test(value.trim())) {
            throw new Error('Private credential in ' + name + '. Remove it before building.')
          }
          if (name === 'VITE_SUPABASE_ANON_KEY' && !value.trim().startsWith('sb_publishable_')) {
            let role
            try { role = JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString()).role } catch {}
            if (role !== 'anon') throw new Error('Supabase client requires a publishable or anonymous key.')
          }
        }
      },
    },
    figmaAssetResolver(),
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
})
