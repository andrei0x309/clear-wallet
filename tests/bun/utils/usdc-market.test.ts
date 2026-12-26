import { expect, test } from "bun:test"
import { usdcMarketUrl } from "@/utils/usdc-market"

const ethereum = { chain: "ETHEREUM", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 }
const base = { chain: "BASE", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 }

test("native USDC opens the matching market without wallet parameters", () => {
    expect(usdcMarketUrl(ethereum)).toBe("https://www.bitpont.com/earn/ethereum/aave/usdc/")
    expect(usdcMarketUrl(base)).toBe("https://www.bitpont.com/earn/base/aave/usdc/")
})

test("no market link for a mismatched chain, lookalike, native coin or wrong decimals", () => {
    const lookalike = { ...base, symbol: "USDC", address: "0x0000000000000000000000000000000000000001" }
    expect(usdcMarketUrl(lookalike)).toBeUndefined()
    expect(usdcMarketUrl({ ...base, chain: "ETHEREUM" })).toBeUndefined()
    expect(usdcMarketUrl({ ...ethereum, chain: "BASE" })).toBeUndefined()
    expect(usdcMarketUrl({ ...ethereum, address: null })).toBeUndefined()
    expect(usdcMarketUrl({ ...base, decimals: 18 })).toBeUndefined()
})
