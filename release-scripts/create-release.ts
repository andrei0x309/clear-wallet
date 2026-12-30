import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {
  CHANGELOG_PATH,
  CREATE_GITHUB_RELEASE,
  DIST_DIR,
  FIREFOX_DIST_DIR,
  RELEASE_BRANCH,
  RELEASE_DIR,
  RELEASE_EXTRA_DIRS,
  RELEASE_FILE_PIPES,
} from '../external.release.scripts.config'
import { foxyfyManifest } from './utils/firefoxify'

const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
create-release.ts

Usage:
  bun run ./release-scripts/create-release.ts [options]

Options:
  --chrome             Build only the Chrome release ZIP
  --firefox            Build only the Firefox release ZIP
  --no-github, rebuild Skip GitHub release creation (build ZIPs only)
  --github             Force GitHub release creation (overrides config)
  --help, -h           Show this help message
`)
  process.exit(0)
}

export function getLastChangeLog(changelog: string, version: string): string | null {
  const escapedVersion = version.replace(/\./g, '\\.')
  const regex = new RegExp(
    `^##\\s+.*\\b${escapedVersion}\\b.*\\r?\\n([\\s\\S]*?)(?=\\r?\\n##\\s|$)`,
    'm',
  )
  const match = changelog.match(regex)
  if (!match) return null
  return match[0].trim()
}

const main = async () => {
  const onlyChrome = args.includes('--chrome')
  const onlyFirefox = args.includes('--firefox')
  const buildChrome = onlyChrome || !onlyFirefox
  const buildFirefox = onlyFirefox || !onlyChrome

  const skipGithub = args.includes('--no-github') || args.includes('rebuild')
  const forceGithub = args.includes('--github')
  const shouldCreateGithubRelease = !skipGithub && (forceGithub || CREATE_GITHUB_RELEASE)

  if (!fs.existsSync(RELEASE_DIR)) {
    fs.mkdirSync(RELEASE_DIR, { recursive: true })
  }

  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  const version: string = pkg.version

  const { ZipArchive } = await import('archiver')

  const createdZips: string[] = []

  // 1. Chrome release ZIP
  if (buildChrome) {
    const archive = new ZipArchive({ zlib: { level: 9 } })
    const chromeZipPath = path.join(RELEASE_DIR, `${version}.zip`)
    const outputZip = fs.createWriteStream(chromeZipPath)

    await new Promise((resolve, reject) => {
      let arch = archive.directory(DIST_DIR, false)
      for (const dir of RELEASE_EXTRA_DIRS) {
        if (fs.existsSync(dir)) arch = arch.directory(dir, dir)
      }
      for (const file of RELEASE_FILE_PIPES) {
        if (fs.existsSync(file)) arch = arch.file(file, { name: file })
      }
      arch.on('error', (err: unknown) => reject(err)).pipe(outputZip)
      outputZip.on('close', () => resolve(true))
      arch.finalize()
    })

    console.log(`✔ Chrome release ZIP created: ${chromeZipPath}`)
    createdZips.push(chromeZipPath)
  }

  // 2. Firefox release ZIP (built into separate FIREFOX_DIST_DIR so DIST_DIR stays untouched)
  if (buildFirefox) {
    foxyfyManifest(DIST_DIR, FIREFOX_DIST_DIR)

    const firefoxOutDir = path.join(RELEASE_DIR, 'firefox')
    if (!fs.existsSync(firefoxOutDir)) {
      fs.mkdirSync(firefoxOutDir, { recursive: true })
    }

    const archive = new ZipArchive({ zlib: { level: 9 } })
    const firefoxZipPath = path.join(firefoxOutDir, `${version}-firefox.zip`)
    const outputZip = fs.createWriteStream(firefoxZipPath)

    await new Promise((resolve, reject) => {
      let arch = archive.directory(FIREFOX_DIST_DIR, false)
      for (const dir of RELEASE_EXTRA_DIRS) {
        if (fs.existsSync(dir)) arch = arch.directory(dir, dir)
      }
      for (const file of RELEASE_FILE_PIPES) {
        if (fs.existsSync(file)) arch = arch.file(file, { name: file })
      }
      arch.on('error', (err: unknown) => reject(err)).pipe(outputZip)
      outputZip.on('close', () => resolve(true))
      arch.finalize()
    })

    console.log(`✔ Firefox release ZIP created: ${firefoxZipPath}`)
    createdZips.push(firefoxZipPath)
  }

  // 3. GitHub release (always runs when enabled, even if CHANGELOG.md lacks a version section)
  if (shouldCreateGithubRelease) {
    const branch = execSync('git rev-parse --abbrev-ref HEAD').toString().trim()
    if (branch !== RELEASE_BRANCH) {
      throw new Error(
        `GitHub releases must be created from "${RELEASE_BRANCH}" (current: "${branch}").`,
      )
    }

    let section: string | null = null
    if (fs.existsSync(CHANGELOG_PATH)) {
      const changelog = fs.readFileSync(CHANGELOG_PATH, 'utf8')
      section = getLastChangeLog(changelog, version)
    }

    const releaseNotes = section || `## Manifest Version ${version}\n\nRelease v${version}.`
    if (!section) {
      console.warn(
        `⚠ No section for ${version} found in ${CHANGELOG_PATH} — creating GitHub release with default notes.`,
      )
    }

    const notesPath = path.join(RELEASE_DIR, `${version}.changelog.md`)
    fs.writeFileSync(notesPath, `${releaseNotes}\n`, 'utf8')

    const assetsArg = createdZips.map((z) => `"${z}"`).join(' ')
    const cmd = `gh release create "v${version}" ${assetsArg} -F "${notesPath}" -t "v${version}"`
    console.log(`🚀 Creating GitHub release v${version}...`)
    execSync(cmd, { stdio: 'inherit' })
    console.log(`✔ GitHub release v${version} published.`)
  }
}

if (import.meta.main) {
  await main()
}