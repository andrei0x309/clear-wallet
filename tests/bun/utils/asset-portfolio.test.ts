import { expect, test } from "bun:test"
import { useAssetPortfolio } from "@/composables/useAssetPortfolio"
import type { Contact, UniSwapPortfolioResponse } from "@/extension/types"

const first = { name: "First", address: "first" }
const second = { name: "Second", address: "second" }

function response(id: string): UniSwapPortfolioResponse {
    return { data: { portfolios: [{
        id,
        tokenBalances: [],
        tokensTotalDenominatedValue: { id, value: 1 },
        tokensTotalDenominatedValueChange: { absolute: { id, value: 1 }, percentage: { id, value: 1 } },
        __typename: "Portfolio",
    }] } }
}

test("clears the previous portfolio before resolving the next account", async () => {
    const next = Promise.withResolvers<Contact | null>()
    let initial = true
    const view = useAssetPortfolio(async () => initial ? first : next.promise, async address => response(address))
    await view.refresh()
    expect(view.portfolio.value?.id).toBe(first.address)

    initial = false
    const pending = view.refresh()
    expect(view.selectedAccount.value).toBeUndefined()
    expect(view.portfolio.value).toBeUndefined()
    expect(view.loading.value).toBe(true)
    next.resolve(null)
    await pending
    expect(view.loading.value).toBe(false)
    expect(view.portfolio.value).toBeUndefined()
})

test("a late portfolio cannot restore a previous account's token rows", async () => {
    const old = Promise.withResolvers<UniSwapPortfolioResponse>()
    const started = Promise.withResolvers<void>()
    let selected = first
    const view = useAssetPortfolio(async () => selected, async address => {
        if (address === first.address) {
            started.resolve()
            return old.promise
        }
        return response(address)
    })
    const pending = view.refresh()
    await started.promise
    selected = second
    await view.refresh()
    old.resolve(response(first.address))
    await pending
    expect(view.selectedAccount.value).toEqual(second)
    expect(view.portfolio.value?.id).toBe(second.address)
})

test("ignores a stale account read and keeps loading until the current request settles", async () => {
    const old = Promise.withResolvers<Contact>()
    const latest = Promise.withResolvers<Contact>()
    const reads: string[] = []
    let initial = true
    const view = useAssetPortfolio(async () => initial ? old.promise : latest.promise, async address => {
        reads.push(address)
        return response(address)
    })
    const pending = view.refresh()
    initial = false
    const current = view.refresh()
    old.resolve(first)
    await pending
    expect(reads).toEqual([])
    expect(view.loading.value).toBe(true)
    latest.resolve(second)
    await current
    expect(reads).toEqual([second.address])
})

test("recovers from a rejected portfolio read on the next visit", async () => {
    let offline = true
    const view = useAssetPortfolio(async () => first, async address => {
        if (offline) throw new Error("offline")
        return response(address)
    })
    await view.refresh()
    expect(view.isError.value).toBe(true)
    expect(view.loading.value).toBe(false)
    expect(view.portfolio.value).toBeUndefined()

    offline = false
    await view.refresh()
    expect(view.isError.value).toBe(false)
    expect(view.portfolio.value?.id).toBe(first.address)
})
