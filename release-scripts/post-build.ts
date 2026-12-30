import fs from 'node:fs'
import path from 'node:path'
import { CLEAN_CONTENT_ASSETS, DIST_DIR } from '../external.release.scripts.config'
import { foxyfyManifest } from './utils/firefoxify'

const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
post-build.ts

Usage:
  bun run ./release-scripts/post-build.ts [options]

Options:
  firefox, --firefox   Generate a separate Firefox build in FIREFOX_DIST_DIR
  --help, -h           Show this help message
`)
  process.exit(0)
}

const isFirefox = args.includes('firefox') || args.includes('--firefox')

const main = async () => {
  const manifestPath = path.join(DIST_DIR, 'manifest.json')
  if (fs.existsSync(manifestPath)) {
    const pkg = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    fs.writeFileSync(manifestPath, JSON.stringify(pkg, null, 2))
  }

  if (CLEAN_CONTENT_ASSETS) {
    const assetsDir = path.join(DIST_DIR, 'assets')
    if (fs.existsSync(assetsDir)) {
      for (const file of fs.readdirSync(assetsDir)) {
        if (file.startsWith('content')) {
          fs.unlinkSync(path.join(assetsDir, file))
        }
      }
    }
  }

  if (isFirefox) {
    await foxyfyManifest()
  }

  console.log('✔ Post-build executed')
}

await main()
