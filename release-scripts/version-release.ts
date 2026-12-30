import { execSync } from 'node:child_process'
import fs from 'node:fs'
import { CHANGELOG_PATH, RELEASE_BRANCH } from '../external.release.scripts.config'

const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
version-release.ts

Usage:
  bun run ./release-scripts/version-release.ts [options]

Options:
  --patch        Bump patch version (default, e.g. 1.0.0 -> 1.0.1)
  --minor        Bump minor version (e.g. 1.0.0 -> 1.1.0)
  --major        Bump major version (e.g. 1.0.0 -> 2.0.0)
  --help, -h     Show this help message
`)
  process.exit(0)
}

type BumpType = 'patch' | 'minor' | 'major'

function bumpVersion(current: string, type: BumpType): string {
  const parts = current.split('.').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid semver version in package.json: "${current}"`)
  }
  const [major, minor, patch] = parts
  if (type === 'major') return `${major + 1}.0.0`
  if (type === 'minor') return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

function ensureChangelogEntry(version: string): void {
  const escapedVersion = version.replace(/\./g, '\\.')
  const headingRegex = new RegExp(`^##\\s+.*\\b${escapedVersion}\\b`, 'm')

  if (!fs.existsSync(CHANGELOG_PATH)) {
    fs.writeFileSync(CHANGELOG_PATH, `# Changelog\n\n## Manifest Version ${version}\n\n- Release v${version}\n`, 'utf8')
    console.log(`✔ Created ${CHANGELOG_PATH} with section for ${version}`)
    return
  }

  const content = fs.readFileSync(CHANGELOG_PATH, 'utf8')
  if (headingRegex.test(content)) return

  const newEntry = `## Manifest Version ${version}\n\n- Release v${version}\n\n`
  const updated = content.replace(/^(#\s+.*\r?\n+)/, `$1${newEntry}`)
  fs.writeFileSync(
    CHANGELOG_PATH,
    updated === content ? `${newEntry}${content}` : updated,
    'utf8',
  )
  console.log(`✔ Prepended section for ${version} to ${CHANGELOG_PATH}`)
}

const main = () => {
  const branch = execSync('git rev-parse --abbrev-ref HEAD').toString().trim()
  if (branch !== RELEASE_BRANCH) {
    throw new Error(
      `Version releases must be run on "${RELEASE_BRANCH}" (current: "${branch}").`,
    )
  }

  const dirty = execSync('git status --porcelain').toString().trim()
  if (dirty) {
    throw new Error('Working tree has uncommitted changes. Commit or stash them before releasing.')
  }

  const bumpType: BumpType = args.includes('--major')
    ? 'major'
    : args.includes('--minor')
      ? 'minor'
      : 'patch'

  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  const oldVersion: string = pkg.version
  const newVersion = bumpVersion(oldVersion, bumpType)

  pkg.version = newVersion
  fs.writeFileSync('package.json', `${JSON.stringify(pkg, null, 2)}\n`, 'utf8')

  ensureChangelogEntry(newVersion)

  execSync(`git add package.json "${CHANGELOG_PATH}"`, { stdio: 'inherit' })
  execSync(`git commit -m "chore: release v${newVersion}"`, { stdio: 'inherit' })
  execSync(`git tag "v${newVersion}"`, { stdio: 'inherit' })
  execSync('git push && git push --tags', { stdio: 'inherit' })

  console.log(`✔ Version bumped ${oldVersion} -> ${newVersion}, tagged v${newVersion}, and pushed.`)
}

main()
