# ![CLW LOGO](/public/assets/extension-icon/wallet_16.png?raw=true "CLW LOGO") Clear EVM wallet

## Description

This is an open source, NON-KYC, privacy-focused, EVM wallet browser extension implementation using Ethers, manifest version 3, Ionic, and Vue, first released on the Chrome Webstore in August 2022.

ATM, it also includes some Farcaster-related features.

For more info, you can check [docs website](https://clear-wallet.flashsoft.eu)

![Featured on Alchemy](/repo_res/alchemy.png?raw=true "Featured on Alchemy")

**Listed on:** ethereum.org, alchemy, product hunt, alternativeto, walletconnect, and most connect kits, including Rainbow, thirdweb, privy, and more.

## How to Build from Github

```bash
git clone https://github.com/andrei0x309/clear-wallet.git
cd clear-wallet
bun install
bun run build # will build extension with chromium manifest in dist/
bun run ext:build:firefox # will build extension with firefox manifest in dist-firefox/
```

This will create a Chromium extension in the `dist` folder and a separate Firefox extension in the `dist-firefox` folder.

You can also generate both Chromium and Firefox zip archives by running:

```bash
bun install
bun run ext:zip
```

This will create both Firefox and Chromium extensions in these locations:

- `releases/<version>.zip` (chromium `<version>` is replaced with the version number)
- `releases/firefox/<version>-firefox.zip` (firefox `<version>` is replaced with the version number)

## Create Source Archive

```bash
bun run ext:source
```

This will create a zip archive containing the source code in `releases/source/<version>.zip` (`<version>` is replaced with the version number).

Building from source is similar:

```bash
unzip <version>.zip -d source-<version>
cd source-<version>
bun install
bun run build # will build extension with chromium manifest in dist/
bun run ext:build:firefox # will build extension with firefox manifest in dist-firefox/
```

<!-- [![Clear EVM Wallet (CLW) - Open source EVM wallet that implements meta mask API. | Product Hunt](https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=381026&theme=dark)](https://www.producthunt.com/posts/clear-evm-wallet-clw?utm_source=badge-featured&utm_medium=badge&utm_souce=badge-clear-evm-wallet-clw) -->

### Badges

[![Quality gate](https://sonarcloud.io/api/project_badges/quality_gate?project=andrei0x309_clear-wallet)](https://sonarcloud.io/summary/new_code?id=andrei0x309_clear-wallet)

### Extended article about this repo

[Article on Mirror](https://mirror.xyz/andrei0x309.eth/9nc8UXrGIGOvz694ZY2gouS1JM9L8-Z8ITLNtirqD6Q)

### Latest Demo Clip
<!-- markdownlint-disable MD034 -->
https://github.com/user-attachments/assets/4f7d267a-7410-43cf-b3bd-0256f1ccc954

### LINKS

[LICENSE.md](LICENSE.md)

[PRIVACY_POLICY.md](PRIVACY_POLICY.md)
