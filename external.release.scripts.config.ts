/**
 * external.release.scripts.config.ts
 *
 * Configuration file for release-scripts/ at the root of your extension project.
 * Edit this file to match your extension's paths, store IDs, and release behavior.
 *
 * Re-running `create-extension-release-scripts` will update the scripts without
 * overwriting your existing settings.
 */

// ─── Directories ──────────────────────────────────────────────────────────────
/** Chromium/Chrome build output directory (kept untouched for unpacked loading). */
export const DIST_DIR = 'dist'

/** Separate Firefox build output directory (generated from DIST_DIR). */
export const FIREFOX_DIST_DIR = 'dist-firefox'

/** Output directory for release ZIPs, changelogs, and source archives. */
export const RELEASE_DIR = 'releases'

// ─── Release ZIP Archives ─────────────────────────────────────────────────────
/** Extra directories (beyond DIST_DIR / FIREFOX_DIST_DIR) to include in release ZIPs. */
export const RELEASE_EXTRA_DIRS: string[] = []

/** Extra root files to include in release ZIPs (missing files are skipped). */
export const RELEASE_FILE_PIPES: string[] = ['LICENSE', 'README.md', 'PRIVACY_POLICY.md']

// ─── Source Archive (for Firefox AMO / store review) ──────────────────────────
/** Directories included in the source archive (missing directories are skipped). */
export const SOURCE_DIR_PIPES: string[] = [
  '.github',
  'public',
  'release-scripts',
  'repo_res',
  'src',
  'tests',
]

/** Root files included in the source archive (missing files are skipped). */
export const SOURCE_FILE_PIPES: string[] = [
    '.browserslistrc',
    '.eslintrc.js',
    '.gitignore',
    'babel.config.js',
    'bun.lockb',
    'capacitor.config.ts',
    'CHANGELOG.md',
    'cypress.json',
    'eval-sandbox.html',
    'funding.json',
    'index.html',
    'ionic.config.json',
    'jest.config.js',
    'LICENSE',
    'package.json',
    'PRIVACY_POLICY.md',
    'README.md',
    'tsconfig.json',
    'firefox-build-instructions.md',
    'vite.config.ts'
]

// ─── Post-build ───────────────────────────────────────────────────────────────
/** Remove `content*` files from `${DIST_DIR}/assets/` during post-build (e.g. CRXJS cleanup). */
export const CLEAN_CONTENT_ASSETS = true

// ─── Firefox Manifest Tweaks ──────────────────────────────────────────────────
/**
 * Override `background.scripts` in the Firefox manifest.
 * Leave `undefined` to automatically use `[manifest.background.service_worker]`
 * from your Chromium manifest (e.g. `service-worker-loader.js` for CRXJS).
 */
export const FIREFOX_BACKGROUND_SCRIPTS: string[] | undefined = ['service-worker-loader.js']

/** Firefox manifest `author` field. */
export const FF_AUTHOR = 'andrei0x309'

/** Firefox manifest `developer` block. */
export const FF_DEVELOPER = {
  name: 'andrei0x309',
  url: 'https://github.com/andrei0x309/clear-wallet',
}

/** Firefox `browser_specific_settings.gecko` block. */
export const FF_GECKO = {
  id: 'clear-wallet@flashsoft.eu',
  strict_min_version: '140.0', // minimum version that supports injecting into world main
  "data_collection_permissions": {
      "required": ["none"]
  }
}

/** Firefox `browser_specific_settings.gecko_android` block (set `undefined` to omit). */
export const FF_GECKO_ANDROID: { strict_min_version: string } | undefined = {
  strict_min_version: '142.0',
}

// ─── GitHub Release & Versioning ──────────────────────────────────────────────
/** Whether `create-release.ts` should create a GitHub release via `gh` CLI. */
export const CREATE_GITHUB_RELEASE = true

/** Git branch required when creating a version tag or GitHub release. */
export const RELEASE_BRANCH = 'main'

/** Path to CHANGELOG.md (relative to project root) for GitHub release notes. */
export const CHANGELOG_PATH = 'CHANGELOG.md'

// ─── Store Publishing (Disabled by default) ──────────────────────────────────
/** Prompt for confirmation (showing exact ZIP paths) before uploading to stores. */
export const STORE_PUBLISH_CONFIRM = true

/** Automatically upload & submit to Chrome Web Store via `ext:publish:stores`. */
export const PUBLISH_CHROME_STORE = true

export const CHROME_STORE_CONFIG = {
  /** 32-character Chrome Web Store extension ID. */
  extensionId: 'djlahdpfkflehaepgohnnodmaajabdlg',
  /** Publisher ID from Chrome Web Store Developer Dashboard -> Account. */
  publisherId: '7ba2f292-dccd-4c6b-9e49-171077210a42',
  /** Whether to immediately submit for review after uploading the ZIP. */
  publish: true,
}

/** Automatically upload & submit to Microsoft Edge Add-ons via `ext:publish:stores`. */
export const PUBLISH_EDGE_STORE = false

export const EDGE_STORE_CONFIG = {
  /** Product ID (GUID) from Microsoft Partner Center -> Extension Overview. */
  productId: '',
  /** Whether to immediately submit the draft for certification after uploading. */
  publish: true,
  /** Optional certification notes sent to Microsoft reviewers. */
  notes: '',
}

/** Automatically upload & submit to Firefox Add-ons (AMO) via `ext:publish:stores`. */
export const PUBLISH_FIREFOX_AMO = true

export const FIREFOX_AMO_CONFIG = {
  /** Listing channel: 'listed' (public AMO) or 'unlisted' (self-hosted signing). */
  channel: 'listed' as 'listed' | 'unlisted',
  /** Auto-build and attach the source archive if `uploadSource` is true. */
  uploadSource: true,
  /** Path to a Markdown/text file with build instructions for AMO reviewers (sent as `approval_notes`). */
  buildInstructionsPath: 'firefox-build-instructions.md',
}
