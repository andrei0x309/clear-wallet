import fs from 'node:fs'
import path from 'node:path'
import {
  RELEASE_DIR,
  SOURCE_DIR_PIPES,
  SOURCE_FILE_PIPES,
} from '../external.release.scripts.config'

const args = process.argv.slice(2)

if (import.meta.main && (args.includes('--help') || args.includes('-h'))) {
  console.log(`
create-source-archive.ts

Usage:
  bun run ./release-scripts/create-source-archive.ts [options]

Options:
  --help, -h   Show this help message
`)
  process.exit(0)
}

export async function buildSourceArchive(): Promise<string> {
  const sourceOutDir = path.join(RELEASE_DIR, 'source')
  if (!fs.existsSync(sourceOutDir)) {
    fs.mkdirSync(sourceOutDir, { recursive: true })
  }

  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))

  const { ZipArchive } = await import('archiver')
  const archive = new ZipArchive({ zlib: { level: 9 } })

  const outputPath = path.join(sourceOutDir, `${pkg.version}.zip`)
  const outputZip = fs.createWriteStream(outputPath)

  await new Promise((resolve, reject) => {
    let arch = archive
    for (const dir of SOURCE_DIR_PIPES) {
      if (fs.existsSync(dir)) {
        arch = arch.directory(dir, dir)
      }
    }
    for (const file of SOURCE_FILE_PIPES) {
      if (fs.existsSync(file)) {
        arch = arch.file(file, { name: file })
      }
    }
    arch.on('error', (err: unknown) => reject(err)).pipe(outputZip)
    outputZip.on('close', () => resolve(true))
    arch.finalize()
  })

  console.log(`✔ Source archive created: ${outputPath}`)
  return outputPath
}

if (import.meta.main) {
  await buildSourceArchive()
}
