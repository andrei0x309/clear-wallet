// Only link verified native USDC deployments. Never construct a URL from token metadata.
export function usdcMarketUrl(token: { chain: string; address: string | null; decimals: number }) {
    if (token.decimals !== 6 || typeof token.address !== "string") return undefined
    const address = token.address.toLowerCase()
    if (token.chain === "ETHEREUM" && address === "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48") {
        return "https://www.bitpont.com/earn/ethereum/aave/usdc/"
    }
    if (token.chain === "BASE" && address === "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913") {
        return "https://www.bitpont.com/earn/base/aave/usdc/"
    }
    return undefined
}
