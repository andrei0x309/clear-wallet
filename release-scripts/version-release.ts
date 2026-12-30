import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { RELEASE_BRANCH } from '../external.release.scripts.config'

const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
version-release.ts

Usage:
  bun run ./release-scripts/version-release.ts [options]

Options:
  --patch      Bump patch version (default: x.y.Z)
  --minor      Bump minor version (x.Y.0)
  --major      Bump major version (X.0.0)
  --help, -h   Show this help message
`)
  process.exit(0)
}

type BumpType = 'patch' | 'minor' | 'major'

function bumpVersion(version: string, type: BumpType = 'patch'): string {
  const parts = version.split('.').map((n) => Number.parseInt(n, 10))
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid semver version: ${version}`)
  }
  if (type === 'major') return `${parts[0] + 1}.0.0`
  if (type === 'minor') return `${parts[0]}.${parts[1] + 1}.0`
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`
}

async function main() {
  const branch = execSync('git branch --show-current').toString().trim()
  if (branch !== RELEASE_BRANCH) {
    console.error(
      `You must be on the '${RELEASE_BRANCH}' branch to create a release (current: '${branch}').`,
    )
    process.exit(1)
  }

  const packageJsonPath = resolve('./package.json')
  const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'))
  const currentVersion: string | undefined = process.env.npm_package_version ?? packageJson.version

  if (!currentVersion) {
    console.error('No version found in package.json')
    process.exit(1)
  }

  const bumpType: BumpType = args.includes('--major')
    ? 'major'
    : args.includes('--minor')
      ? 'minor'
      : 'patch'

  const nextVersion = bumpVersion(currentVersion, bumpType)
  const tags = execSync('git tag --list').toString().split(/\r?\n/)
  if (tags.includes(`v${nextVersion}`)) {
    console.error(`Tag v${nextVersion} already exists`)
    process.exit(1)
  }

  packageJson.version = nextVersion
  writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`)

  execSync('git add .', { stdio: 'inherit' })
  execSync(`git commit -m "${packageJson.name}@v${nextVersion}"`, { stdio: 'inherit' })
  execSync(`git tag v${nextVersion}`, { stdio: 'inherit' })
  execSync('git push --follow-tags', { stdio: 'inherit' })

  console.log(`✔ Released ${packageJson.name}@v${nextVersion}`)
}

await main()
