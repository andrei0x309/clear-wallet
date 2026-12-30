import fs from 'node:fs'
import path from 'node:path'
import {
  DIST_DIR,
  FF_AUTHOR,
  FF_DEVELOPER,
  FF_GECKO,
  FF_GECKO_ANDROID,
  FIREFOX_BACKGROUND_SCRIPTS,
  FIREFOX_DIST_DIR,
} from '../../external.release.scripts.config'

/**
 * Copies `sourceDir` (Chromium build) into `targetDir` (Firefox build) and
 * transforms `manifest.json` inside `targetDir` for Firefox, leaving `sourceDir`
 * completely untouched so unpacked Chrome extensions keep working.
 */
export const foxyfyManifest = async (
  sourceDir = DIST_DIR,
  targetDir = FIREFOX_DIST_DIR,
): Promise<void> => {
  const sourceManifestPath = path.join(sourceDir, 'manifest.json')
  if (!fs.existsSync(sourceManifestPath)) {
    throw new Error(`Manifest not found at ${sourceManifestPath}. Run your build first.`)
  }

  // Mirror sourceDir -> targetDir cleanly
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true })
  }
  fs.cpSync(sourceDir, targetDir, { recursive: true })

  const targetManifestPath = path.join(targetDir, 'manifest.json')
  const pkg = JSON.parse(fs.readFileSync(targetManifestPath, 'utf8'))

  // Determine Firefox background scripts: explicit config > service_worker fallback
  const bgScripts =
    FIREFOX_BACKGROUND_SCRIPTS && FIREFOX_BACKGROUND_SCRIPTS.length > 0
      ? FIREFOX_BACKGROUND_SCRIPTS
      : pkg?.background?.service_worker
        ? [pkg.background.service_worker]
        : undefined

  if (bgScripts) {
    pkg.background = {
      scripts: bgScripts,
      type: 'module',
    }
  } else {
    console.warn(
      'No background.service_worker in manifest and FIREFOX_BACKGROUND_SCRIPTS is unset; leaving background unchanged.',
    )
  }

  // Strip Chromium-only fields
  delete pkg.version_name
  delete pkg.sandbox
  delete pkg.minimum_chrome_version

  // Remove use_dynamic_url from web_accessible_resources
  if (Array.isArray(pkg.web_accessible_resources)) {
    pkg.web_accessible_resources = pkg.web_accessible_resources.map(
      (resource: Record<string, unknown>) => {
        const copy = { ...resource }
        delete copy.use_dynamic_url
        return copy
      },
    )
  }

  // Add Firefox metadata from config
  pkg.author = FF_AUTHOR
  pkg.developer = FF_DEVELOPER
  pkg.browser_specific_settings = {
    gecko: FF_GECKO,
    ...(FF_GECKO_ANDROID ? { gecko_android: FF_GECKO_ANDROID } : {}),
  }

  fs.writeFileSync(targetManifestPath, JSON.stringify(pkg, null, 2))
  console.log(`✔ Firefox build prepared in ${targetDir}/`)
}
