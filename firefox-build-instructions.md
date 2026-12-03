## Build from source

Unzip source-x.x.x # x.x.x is replaced with the version number

Commands:

cd source-x.x.x # x.x.x is replaced with the version number
bun install
bun run build-firefox # will build extension with firefox manifest

## Alternatively build from GitHub

Commands:

git clone https://github.com/andrei0x309/clear-wallet.git
cd clear-wallet
bun install
bun run build # will build extension with chromium manifest
bun run build-firefox # will build extension with firefox manifest
