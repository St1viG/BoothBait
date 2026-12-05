// Prints the rendered size of each module group in each chunk. Run from the frontend folder: node sizes.mjs <outDir>
import { build } from 'vite'

const groups = {}
await build({
  logLevel: 'silent',
  build: { outDir: process.argv[2], emptyOutDir: true },
  plugins: [
    {
      name: 'sizes',
      generateBundle(_, bundle) {
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== 'chunk') continue
          console.log('chunk', chunk.fileName, chunk.code.length, 'entry', chunk.isEntry, 'dynamic', chunk.isDynamicEntry)
          for (const [id, mod] of Object.entries(chunk.modules)) {
            const p = id.split('\\').join('/')
            let key
            if (p.includes('node_modules/')) {
              const rest = p.split('node_modules/').pop().split('/')
              key = 'nm:' + rest.slice(0, rest[0].startsWith('@') ? 2 : 1).join('/')
            } else {
              key = p.replace(/^.*\/frontend\//, '').split('/').slice(0, 4).join('/')
            }
            const k = chunk.fileName + ' ' + key
            groups[k] = (groups[k] ?? 0) + mod.renderedLength
          }
        }
      },
    },
  ],
})
for (const [k, v] of Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 32)) console.log(String(v).padStart(7), k)
