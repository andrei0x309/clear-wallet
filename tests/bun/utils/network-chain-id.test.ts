import { afterEach, beforeEach, expect, test } from "bun:test"
import type { Network } from "@/extension/types"
import { getNetworks, getSelectedNetwork, saveNetwork, saveSelectedNetwork } from "@/utils/platform"

const storageData = new Map<string, unknown>()
let originalChrome: PropertyDescriptor | undefined

const createChromeMock = () => {
    const area = {
        get: async (key: string) => ({ [key]: storageData.get(key) }),
        set: async (values: Record<string, unknown>) => {
            for (const [key, value] of Object.entries(values)) {
                storageData.set(key, value)
            }
        },
    }

    return { storage: { local: area, session: area } } as unknown as typeof chrome
}

beforeEach(() => {
    storageData.clear()
    originalChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome")
    Object.defineProperty(globalThis, "chrome", {
        configurable: true,
        value: createChromeMock(),
    })
})

afterEach(() => {
    if (originalChrome) {
        Object.defineProperty(globalThis, "chrome", originalChrome)
    } else {
        Reflect.deleteProperty(globalThis, "chrome")
    }
})

test("normalizes legacy network chain IDs when loading and saving networks", async () => {
    storageData.set("networks", {
        "137": {
            name: "Polygon",
            chainId: "137",
            rpc: "https://polygon.example",
        },
    })

    const loadedNetworks = await getNetworks()
    expect(loadedNetworks[137].chainId).toBe(137)
    expect((storageData.get("networks") as Record<string, Network>)["137"].chainId).toBe(137)

    await saveNetwork({
        name: "Base",
        chainId: "8453",
        rpc: "https://base.example",
    } as unknown as Network)
    expect((storageData.get("networks") as Record<string, Network>)["8453"].chainId).toBe(8453)

    storageData.set("selectedNetwork", {
        name: "Optimism",
        chainId: "10",
        rpc: "https://optimism.example",
    })
    expect((await getSelectedNetwork()).chainId).toBe(10)
    expect((storageData.get("selectedNetwork") as Network).chainId).toBe(10)

    await saveSelectedNetwork({
        name: "Ethereum",
        chainId: "1",
        rpc: "https://ethereum.example",
    } as unknown as Network)
    expect((storageData.get("selectedNetwork") as Network).chainId).toBe(1)
})
