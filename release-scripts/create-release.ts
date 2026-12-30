import { spawn } from 'node:child_process'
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
  --chrome             Build only the Chrome/Chromium release ZIP
  --firefox            Build only the Firefox release ZIP
  --no-github, rebuild Skip creating a GitHub release (ZIPs only)
  --github             Force creating a GitHub release (overrides config)
  --help, -h           Show this help message
`)
  process.exit(0)
}

async function readFirst2000Characters(filePath: string): Promise<string> {
  const fileStream = fs.createReadStream(filePath, { encoding: 'utf8' })
  let data = ''
  for await (const chunk of fileStream) {
    data += chunk
    if (data.length >= 2000) break
  }
  return data.substring(0, 2000)
}

function limitedSplit(str: string, delimiter: string, limit: number): string[] {
  if (limit <= 0) throw new Error('Limit must be greater than 0')
  const result: string[] = []
  let remaining: string = str
  for (let i = 0; i < limit; i++) {
    const index = remaining.indexOf(delimiter)
    if (index === -1) break
    result.push(remaining.substring(0, index))
    remaining = remaining.substring(index + delimiter.length)
  }
  return result
}

export const getLastChangeLog = async (): Promise<string> => {
  if (!fs.existsSync(CHANGELOG_PATH)) return ''
  const mainChangeLog = await readFirst2000Characters(CHANGELOG_PATH)
  const manifestVersions = limitedSplit(mainChangeLog, '##', 2)[1]
  return manifestVersions ? `##${manifestVersions}` : ''
}

async function createZip(buildDir: string, outputPath: string): Promise<void> {
  const outDir = path.dirname(outputPath)
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })

  const { ZipArchive } = await import('archiver')
  const archive = new ZipArchive({ zlib: { level: 9 } })
  const outputZip = fs.createWriteStream(outputPath)

  await new Promise((resolve, reject) => {
    let arch = archive
    arch = arch.directory(buildDir, false)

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

  console.log(`✔ Created release archive: ${outputPath}`)
}

async function runGh(ghArgs: string[]): Promise<{ code: number; output: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn('gh', ghArgs, { shell: false })
    let result = ''
    p.stdout.on('data', (data) => {
      result += data.toString()
    })
    p.stderr.on('data', (data) => {
      result += data.toString()
    })
    p.on('error', (err) => reject(err))
    p.on('close', (code) => resolve({ code: code ?? 1, output: result.trim() }))
  })
}

async function createGitHubRelease(version: string, assetPaths: string[]): Promise<void> {
  if (!fs.existsSync(RELEASE_DIR)) fs.mkdirSync(RELEASE_DIR, { recursive: true })

  const tag = `v${version}`
  const changeLogPath = path.join(RELEASE_DIR, `${version}.changelog.md`)
  const releaseCreationDate = new Date().toISOString()
  fs.writeFileSync(
    changeLogPath,
    `# Latest changes - (${releaseCreationDate})\n\n${await getLastChangeLog()}`,
  )

  const viewRes = await runGh(['release', 'view', tag])
  if (viewRes.code !== 0) {
    const createRes = await runGh([
      'release',
      'create',
      tag,
      '-F',
      changeLogPath,
      '--target',
      RELEASE_BRANCH,
    ])
    if (createRes.output) console.log(createRes.output)
    if (createRes.code !== 0) {
      throw new Error(`gh release create failed (exit ${createRes.code}): ${createRes.output}`)
    }
  } else {
    console.log(`ℹ Release ${tag} already exists — uploading assets with --clobber`)
  }

  // Upload assets separately with retry to avoid GitHub uploads.github.com 404 replication lag
  const maxAttempts = 3
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const uploadRes = await runGh(['release', 'upload', tag, ...assetPaths, '--clobber'])
    if (uploadRes.code === 0) {
      if (uploadRes.output) console.log(uploadRes.output)
      return
    }
    const is404 = uploadRes.output.includes('HTTP 404')
    if (is404 && attempt < maxAttempts) {
      console.warn(
        `⚠ GitHub upload returned 404 (attempt ${attempt}/${maxAttempts}), retrying in 2s...`,
      )
      await new Promise((r) => setTimeout(r, 2000))
      continue
    }
    throw new Error(`gh release upload failed (exit ${uploadRes.code}): ${uploadRes.output}`)
  }
}

const main = async () => {
  const onlyChrome = args.includes('--chrome') && !args.includes('--firefox')
  const onlyFirefox = args.includes('--firefox') && !args.includes('--chrome')
  const buildChrome = !onlyFirefox
  const buildFirefox = !onlyChrome

  const skipGithub = args.includes('rebuild') || args.includes('--no-github')
  const forceGithub = args.includes('--github')
  const shouldPublishGithub = forceGithub || (CREATE_GITHUB_RELEASE && !skipGithub)

  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  const version: string = pkg.version
  const assets: string[] = []

  if (buildChrome) {
    if (!fs.existsSync(DIST_DIR)) {
      throw new Error(`Build directory "${DIST_DIR}" not found. Run your build first.`)
    }
    const chromeZip = path.join(RELEASE_DIR, `${version}.zip`)
    await createZip(DIST_DIR, chromeZip)
    assets.push(chromeZip)
  }

  if (buildFirefox) {
    if (fs.existsSync(DIST_DIR)) {
      await foxyfyManifest(DIST_DIR, FIREFOX_DIST_DIR)
    } else if (!fs.existsSync(FIREFOX_DIST_DIR)) {
      throw new Error(
        `Neither "${DIST_DIR}" nor "${FIREFOX_DIST_DIR}" found. Run your build first.`,
      )
    }
    const firefoxZip = path.join(RELEASE_DIR, 'firefox', `${version}-firefox.zip`)
    await createZip(FIREFOX_DIST_DIR, firefoxZip)
    assets.push(firefoxZip)
  }

  if (shouldPublishGithub && assets.length > 0) {
    await createGitHubRelease(version, assets)
    console.log(`✔ GitHub release v${version} published`)
  } else {
    console.log('✔ Release archives ready (GitHub release skipped)')
  }
}

await main()
