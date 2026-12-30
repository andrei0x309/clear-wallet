import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline/promises'
import {
  FIREFOX_AMO_CONFIG,
  PUBLISH_CHROME_STORE,
  PUBLISH_EDGE_STORE,
  PUBLISH_FIREFOX_AMO,
  RELEASE_DIR,
  STORE_PUBLISH_CONFIRM,
} from '../external.release.scripts.config'
import { buildSourceArchive } from './create-source-archive'
import {
  publishToChromeWebStore,
  publishToEdgeAddons,
  publishToFirefoxAmo,
} from './utils/store-publishers'

const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
publish-stores.ts

Usage:
  bun run ./release-scripts/publish-stores.ts [options]

Options:
  --chrome       Upload to Chrome Web Store (overrides config flag)
  --edge         Upload to Microsoft Edge Add-ons (overrides config flag)
  --firefox      Upload to Firefox Add-ons / AMO (overrides config flag)
  --all          Upload to all three stores
  --yes, -y      Skip confirmation prompt (for CI)
  --no-confirm   Skip confirmation prompt
  --help, -h     Show this help message
`)
  process.exit(0)
}

function formatSize(filePath: string): string {
  if (!fs.existsSync(filePath)) return 'MISSING'
  const bytes = fs.statSync(filePath).size
  return `${(bytes / 1024).toFixed(1)} KB`
}

async function confirmPublish(summaryLines: string[]): Promise<boolean> {
  console.log('\n📦 Store Publish Summary:')
  for (const line of summaryLines) {
    console.log(`  ${line}`)
  }
  console.log('')

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = await rl.question('Proceed with uploading to the store(s) above? [y/N]: ')
    return answer.trim().toLowerCase() === 'y' || answer.trim().toLowerCase() === 'yes'
  } finally {
    rl.close()
  }
}

const main = async () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  const version: string = pkg.version

  const forceAll = args.includes('--all')
  const explicitTarget =
    args.includes('--chrome') || args.includes('--edge') || args.includes('--firefox')

  const doChrome = forceAll || (explicitTarget ? args.includes('--chrome') : PUBLISH_CHROME_STORE)
  const doEdge = forceAll || (explicitTarget ? args.includes('--edge') : PUBLISH_EDGE_STORE)
  const doFirefox = forceAll || (explicitTarget ? args.includes('--firefox') : PUBLISH_FIREFOX_AMO)

  if (!doChrome && !doEdge && !doFirefox) {
    console.log(
      'ℹ No stores enabled. Enable PUBLISH_* flags in external.release.scripts.config.ts or pass --chrome / --edge / --firefox / --all.',
    )
    process.exit(0)
  }

  const chromeZip = path.join(RELEASE_DIR, `${version}.zip`)
  const firefoxZip = path.join(RELEASE_DIR, 'firefox', `${version}-firefox.zip`)
  let sourceZip = path.join(RELEASE_DIR, 'source', `${version}.zip`)

  // Auto-build Firefox source archive if needed and missing
  if (doFirefox && FIREFOX_AMO_CONFIG.uploadSource && !fs.existsSync(sourceZip)) {
    console.log(`ℹ Source archive not found at ${sourceZip} — building it now...`)
    sourceZip = await buildSourceArchive()
  }

  // Validate required ZIPs exist before prompting
  const missing: string[] = []
  if ((doChrome || doEdge) && !fs.existsSync(chromeZip)) missing.push(chromeZip)
  if (doFirefox && !fs.existsSync(firefoxZip)) missing.push(firefoxZip)
  if (missing.length > 0) {
    throw new Error(`Missing release ZIP(s): ${missing.join(', ')}. Run \`bun run ext:zip\` first.`)
  }

  // Build confirmation summary
  const summary: string[] = [`Version: v${version}`]
  if (doChrome) summary.push(`• Chrome Web Store   → ${chromeZip} (${formatSize(chromeZip)})`)
  if (doEdge) summary.push(`• Microsoft Edge     → ${chromeZip} (${formatSize(chromeZip)})`)
  if (doFirefox) {
    summary.push(`• Firefox AMO        → ${firefoxZip} (${formatSize(firefoxZip)})`)
    if (FIREFOX_AMO_CONFIG.uploadSource) {
      summary.push(`  └─ Source archive  → ${sourceZip} (${formatSize(sourceZip)})`)
    }
    if (FIREFOX_AMO_CONFIG.buildInstructionsPath) {
      const notesStatus = fs.existsSync(FIREFOX_AMO_CONFIG.buildInstructionsPath)
        ? FIREFOX_AMO_CONFIG.buildInstructionsPath
        : `${FIREFOX_AMO_CONFIG.buildInstructionsPath} (not found, will skip)`
      summary.push(`  └─ Build notes     → ${notesStatus}`)
    }
  }

  const skipConfirm = args.includes('--yes') || args.includes('-y') || args.includes('--no-confirm')
  if (STORE_PUBLISH_CONFIRM && !skipConfirm) {
    const ok = await confirmPublish(summary)
    if (!ok) {
      console.log('❌ Store publish aborted.')
      process.exit(0)
    }
  } else {
    for (const line of summary) console.log(line)
  }

  if (doChrome) await publishToChromeWebStore(chromeZip)
  if (doEdge) await publishToEdgeAddons(chromeZip)
  if (doFirefox) {
    await publishToFirefoxAmo(firefoxZip, FIREFOX_AMO_CONFIG.uploadSource ? sourceZip : undefined)
  }

  console.log('\n✅ Store publishing complete!')
}

await main()
