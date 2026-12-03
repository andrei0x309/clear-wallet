import type { Network, Account, Prices, Settings, Networks, HistoryItem, ContractActions, ContractAction, Contact } from '@/extension/types'
import type { Ref } from 'vue'

const pottentialMissingSettings = ['copyLowerCaseAddress']

const defaultSettings = {
    enableStorageEnctyption: false,
    encryptAfterEveryTx: false,
    lockOutEnabled: false,
    lockOutPeriod: 2,
    lockOutBlocked: false,
    showRawTransactionData: true,
    enableAssetTransactionSimulation: false,
    assetTransactionSimulationAlchemyKey: '',
    theme: 'system',
    lastLock: Date.now(),
    lastRPCNotification: Date.now(),
    copyLowerCaseAddress: false,
    lastExecutedMigration: '',
}

const defaultAbis = {} as {
    [key: string]: string
}

export const CLW_CONTEXT_MENU_ID = 'clw-paste-address'

export const storageSave = async (key: string, value: any): Promise<void> =>{
    await chrome.storage.local.set({ [key]: value })
}

export const storageGet = async (key: string): Promise<{ [key: string]: any }> => {
    return await chrome.storage.local.get(key)
}

export const sessionGet = async (key: string): Promise<{ [key: string]: any }> => {
    return await chrome.storage.session.get(key)
}

export const sessionSave = async (key: string, value: any): Promise<void> => {
    await chrome.storage.session.set({ [key]: value })
}

export const storageWipe = async (): Promise<void> => {
    await chrome.storage.local.clear()
}

export const getNetworks = async (): Promise<Networks> => {
    const networks = (await storageGet('networks'))?.networks ?? {} as Networks
    const normalizedNetworks = normalizeNetworks(networks)
    if (normalizedNetworks !== networks) {
        await storageSave('networks', normalizedNetworks)
    }
    return normalizedNetworks
}

export const replaceNetworks = async (networks: Networks): Promise<void> => {
    await storageSave('networks', normalizeNetworks(networks))
}

export const saveNetwork = async (network: Network): Promise<void> => {
    const saveNetworks = await getNetworks()
    const normalizedNetwork = normalizeNetwork(network)
    saveNetworks[normalizedNetwork.chainId] = normalizedNetwork
    await storageSave('networks', saveNetworks)
}

const normalizeNetwork = (network: Network): Network => {
    if (typeof network.chainId === 'number') {
        return network
    }

    const chainId = Number(network.chainId)
    return Number.isSafeInteger(chainId) && chainId > 0
        ? { ...network, chainId }
        : network
}

const normalizeNetworks = (networks: Networks): Networks => {
    let changed = false
    const normalizedNetworks: Networks = {}
    for (const [key, network] of Object.entries(networks)) {
        const normalizedNetwork = normalizeNetwork(network)
        normalizedNetworks[Number(key)] = normalizedNetwork
        changed = changed || normalizedNetwork !== network
    }
    return changed ? normalizedNetworks : networks
}

export const getSelectedNetwork  = async (): Promise<Network > => {
    const selectedNetwork = (await storageGet('selectedNetwork'))?.selectedNetwork
    if (!selectedNetwork) {
        return null as unknown as Network
    }

    const normalizedNetwork = normalizeNetwork(selectedNetwork)
    if (normalizedNetwork !== selectedNetwork) {
        await storageSave('selectedNetwork', normalizedNetwork)
    }
    return normalizedNetwork
}


export const saveSelectedNetwork  = async (selectedNetwork: Network ): Promise<void> => {
    await storageSave('selectedNetwork', normalizeNetwork(selectedNetwork))
}


export const getContacts = async (): Promise<Contact[]> => {
    return (await storageGet('contacts')).contacts ?? [] as Contact[]
}

export const saveContact = async (contact: Contact): Promise<void> => {
    const savedContacts = await getContacts()
    await storageSave('contacts', [contact, ...savedContacts])
}

export const replaceContacts = async (contacts: Contact[]): Promise<void> => {
    await storageSave('contacts', contacts)
}

export const getAccounts = async (): Promise<Account[]> => {
    return (await storageGet('accounts')).accounts ?? [] as Account[]
}

export const saveAccount = async (account: Account): Promise<void> => {
    const savedAccounts = await getAccounts()
    await storageSave('accounts', [account, ...savedAccounts])
}

export const replaceAccounts = async (accounts: Account[]): Promise<void> => {
    await storageSave('accounts', accounts)
}

export const getSelectedAccount = async (): Promise<Account> => {
    return (await storageGet('selectedAccount'))?.selectedAccount ?? null as unknown as Account
}


export const saveSelectedAccount = async (selectedAccount: Account): Promise<void> => {
    await storageSave('selectedAccount', selectedAccount )
}

export const getTempPkForAccount = async (address: string): Promise<string> => {
    return (await sessionGet( `temp-pk-${address}`))?.[`temp-pk-${address}`] ?? (await getAccounts()).find((a) => a.address === address)?.pk ?? ''
}

export const saveTempPkForAccount = async (address: string, pk: string): Promise<void> => {
    await sessionSave( `temp-pk-${address}`, pk )
}


export const setPrices = async (prices: Prices): Promise<void> => {
    await storageSave('prices', prices )
}

export const getPrices = async (): Promise<Prices> => {
    return (await storageGet('prices'))?.prices ?? {} as unknown as Prices
}

export const getHistory = async (): Promise<HistoryItem[]> => {
    return (await storageGet('history'))?.history ?? [] as unknown as Prices
}

export const addToHistory = async (historyItem: HistoryItem): Promise<void> => {
    const history = await getHistory()
    if (history.length >= 100) {
        history.pop()
        history.unshift(historyItem)
    } else {
        history.unshift(historyItem)
    }
    await storageSave('history', history)
}

export const wipeHistory = async (): Promise<void> => {
    await storageSave('history', [])
}

export const getSettings = async (): Promise<Settings> => {
    const settings = (await storageGet('settings'))?.settings ?? defaultSettings as unknown as Settings
    pottentialMissingSettings.forEach( (s: string) => {
        if(settings[s] === undefined) {
            settings[s as keyof Settings] = defaultSettings[s as keyof Settings]
        }
    })
    return settings
}

export const setSettings = async (settings: Settings): Promise<void> => {
    await storageSave('settings', settings )
}

export const getAllAbis = async (): Promise<{ [key: string]: string }> => {
    return ((await storageGet('abis'))?.abis) ?? defaultAbis
}

export const getAbis = async (name: string): Promise<string> => {
    return (await getAllAbis())?.[name] ?? ''
}

export const setAbi = async ({
    name ,
    content
}: {
    name: string
    content: string
}): Promise<void> => {
    const abis = await getAllAbis() || defaultAbis
    await storageSave('abis', { ...abis, [name]: content })
}

export const setAbis = async (abis: { [key: string]: string }): Promise<void> => {
    await storageSave('abis', abis)
}

export const removeAllAbis = async (): Promise<void> => {
    await storageSave('abis', defaultAbis)
}

export const readCAGetAll = async (): Promise<ContractActions> => {
    return ((await storageGet('read-actions'))?.['read-actions'] ?? {}) as ContractActions
}

export const readCAGet = async (action: string): Promise<ContractAction | undefined> => {
    return ((await readCAGetAll())?.[action]) as ContractAction
}

export const readCASet = async (action: ContractAction): Promise<void> => {
    const actions = await readCAGetAll()
    await storageSave('read-actions', { ...actions, [action.name]: action })
}

export const readCARemove = async (action: string): Promise<void> => {
    const actions = await readCAGetAll()
    delete actions[action]
    await storageSave('read-actions', actions)
}

export const readCAWipe = async (): Promise<void> => {
    await storageSave('read-actions', {})
}

export const writeCAGetAll = async (): Promise<ContractActions> => {
    return ((await storageGet('write-actions'))?.['write-actions'] ?? {}) as ContractActions
}

export const writeCAGet = async (action: string): Promise<ContractAction | undefined> => {
    return ((await writeCAGetAll())?.[action]) as ContractAction
}

export const writeCASet = async (action: ContractAction): Promise<void> => {
    const actions = await writeCAGetAll()
    await storageSave('write-actions', { ...actions, [action.name]: action })
}

export const writeCARemove = async (action: string): Promise<void> => {
    const actions = await writeCAGetAll()
    delete actions[action]
    await storageSave('write-actions', actions)
}

export const writeCAWipe = async (): Promise<void> => {
    await storageSave('write-actions', {})
}

export const setCachedFcAuthToken = async (token: string): Promise<void> => {
    await storageSave('fcAuthToken', token)
}

export const getCachedFcAuthToken = async (): Promise<string> => {
    return (await storageGet('fcAuthToken'))?.fcAuthToken ?? ''
}


export const blockLockout = async (): Promise<Settings> => {
    const settings = await getSettings()
    settings.lockOutBlocked = true
    await setSettings(settings)
    return settings
}

export const unBlockLockout = async (): Promise<Settings> => {
    const settings = await getSettings()
    settings.lockOutBlocked = false
    await setSettings(settings)
    return settings
}

export const getBalanceCache = async (): Promise<string> => {
    return (await storageGet('balance'))?.balance ?? '0x0'
}

export const setBalanceCache = async (balance: string): Promise<void> => {
    await storageSave('balance', balance )
}

export const smallRandomString = (size = 7) => {
    if(size <= 7) {
    return (Math.random() + 1).toString(36).substring(0,7);
    } else {
        let str = ''
        for(let i = 0; i < (size / 7) << 0; i++){
            str+=(Math.random() + i).toString(36).substring(0,7);
        }
        return str.substring(0, size)
    }
}

export const clearPk = async (): Promise<void> => {
    let accounts = await getAccounts()
    const accProm = accounts.map(async a => {
        if(a.encPk) {
            a.pk = ''
            saveTempPkForAccount(a.address, '')
        }
      return a
    })
    accounts = await Promise.all(accProm)
    await Promise.all([replaceAccounts(accounts), saveSelectedAccount(accounts[0])])
}

export const hexTostr = (hexStr: string) => {
    if (hexStr.substring(0, 2) !== '0x') {
       return hexStr
    }
    hexStr = hexStr.substring(2);
    const match = hexStr.match(/../g);
    const bytes = new Uint8Array(match ? match.map(h => Number.parseInt(h, 16)) : []);
    try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    return decoder.decode(bytes);
    } catch {
        const chunks = [];
        for (let i = 0, charsLength = hexStr.length; i < charsLength; i += 2) {
            chunks.push(hexStr.substring(i, i + 2));
        }
       return chunks.reduce(
       (pv, cv) => `${pv}${String.fromCharCode(Number.parseInt(cv, 16))}`,
               '')
       }
};

export const strToHex = (str: string) =>  `0x${str.split('').map( s => s.charCodeAt(0).toString(16)).join('')}`

export const numToHexStr = (num: number | bigint) => `0x${num.toString(16)}`

export const copyText = async (address: string, toastRef: Ref<boolean>) => {
    await navigator.clipboard.writeText(address)
    toastRef.value = true
}

export const getUrl = (url: string) => chrome.runtime.getURL(url)

export const paste = (id: string) => {
    const el = document.querySelector(`#${id} input.native-input`) as HTMLInputElement
    if(el){
      el.focus();
      (document as any)?.execCommand('paste')
    }
}

export const pasteTextArea = (id: string) => {
    const el = document.querySelector(`#${id} textarea`) as HTMLTextAreaElement
    if(el){
      el.focus();
      (document as any)?.execCommand('paste')
    }
}

let enableRightClickPasteAddrPromise: Promise<void> | null = null

export const enableRightClickPasteAddr = async () => {
    if (enableRightClickPasteAddrPromise) {
        await enableRightClickPasteAddrPromise
        return
    }

    enableRightClickPasteAddrPromise = (async () => {
        try {
            await chrome.contextMenus.remove(CLW_CONTEXT_MENU_ID)
            await chrome.contextMenus.create({
                id: CLW_CONTEXT_MENU_ID,
                title: 'Paste Current Address',
                contexts: ['editable'],
            })
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            if (!message.includes('duplicate id')) {
                console.warn('Failed to initialize paste-address context menu', error)
            }
        } finally {
            enableRightClickPasteAddrPromise = null
        }
    })()

    await enableRightClickPasteAddrPromise
}

export const pasteToFocused = () => {
    const el = document.activeElement as HTMLInputElement
    if(el){
      el?.focus();
      (document as any)?.execCommand('paste')
    }
}

export const openTab = (url: string) => {
    chrome.tabs.create({
        url
      });
}

export const getVersion = () => chrome?.runtime?.getManifest()?.version ?? ''

export const isFirefox = () => {
 return chrome?.runtime.getURL('').startsWith('moz-extension://')
}