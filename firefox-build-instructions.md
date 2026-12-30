## Build from source

Unzip `source-<version>.zip` into a directory (where `<version>` is the extension version number, e.g. `1.5.10`).

Requirements:
- Bun (`>= 1.4.0`)

Commands:

```bash
unzip source-<version>.zip -d source-<version>
cd source-<version>
bun install
bun run ext:build:firefox # builds the Firefox extension into dist-firefox/
```

The built Firefox extension package will be located in `dist-firefox/`.

## Alternatively build from GitHub

Commands:

```bash
git clone https://github.com/andrei0x309/clear-wallet.git
cd clear-wallet
bun install
bun run ext:build:firefox # builds the Firefox extension into dist-firefox/
```
