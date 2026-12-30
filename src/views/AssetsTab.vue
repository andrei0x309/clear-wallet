<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Assets</ion-title>
        <ion-buttons slot="end" v-if="!noSelectedAccount">
          <ion-button
            @click="loadAssets(true)"
            :disabled="loading"
            aria-label="Refresh assets"
          >
            <ion-icon slot="icon-only" :icon="refreshOutline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-loading
        :is-open="loading"
        cssClass="my-custom-class"
        message="Assets loading, from popular chains, can take 5 - 15 seconds..."
        :key="`k${loading}`"
        @didDismiss="loading = false"
      >
      </ion-loading>
      <ion-toast
        position="top"
        :is-open="toastState"
        @didDismiss="toastState = false"
        message="Copied to clipboard"
        :duration="1500"
      ></ion-toast>
      <template v-if="!noSelectedAccount">
        <ion-item>
          <ion-label style="text-align: center"
            >Assets for: {{ selectedAccount?.name }}</ion-label
          >
        </ion-item>
        <ion-item button @click="copyText(selectedAccount?.address, getToastRef())">
          <p style="font-size: 0.7rem">{{ selectedAccount?.address }}</p>
          <ion-icon style="margin-left: 0.5rem" :icon="copyOutline"></ion-icon>
        </ion-item>
        <ion-item v-if="assetsValue?.value > 0">
          <ion-list style="width: 100%; display: grid; justify-content: center">
            <ion-item class="no-inner-border">
              <b>Total Value:&nbsp;</b>
              <span style="color: #ffcc00; font-size: 0.95rem">
                {{ formatNumber(assetsValue?.value, 2) }} $</span
              >
            </ion-item>
          </ion-list>
        </ion-item>
      </template>
      <ion-item>
        <div style="display: flex; flex-direction: column; margin: auto">
          <button alt="ERC20 Bridge" @click="openTab(BRIDGE_URL)" class="bridge-button">
            <bridge-icon />
            Community ERC20 Bridge
          </button>
        </div>
      </ion-item>
      <template v-if="noSelectedAccount">
        <p class="warn-msg">
          No account selected, please select an account to see assets.
        </p>
      </template>
      <template v-else-if="isError">
        <p class="warn-msg">
          Assets info could not be retrieved because of an http error, API down or
          connectivity issues.
        </p>
      </template>
      <template v-else-if="noAssets">
        <p class="warn-msg">No known assets found for this wallet address.</p>
      </template>
      <template v-else>
        <ion-list>
          <ion-item>
            <ion-label style="text-align: center">Tokens</ion-label>
          </ion-item>
          <ion-list>
            <ion-item v-for="token of shownTokens" :key="token.id">
              <ion-avatar style="margin-right: 1rem; width: 1.6rem; height: 1.6rem">
                <img
                  v-if="token?.token?.project?.logoUrl"
                  :alt="token?.token?.name"
                  :src="token?.token?.project?.logoUrl"
                />
                <img
                  v-else
                  :alt="token?.token?.name"
                  :src="getUrl('assets/randomGrad.svg')"
                />
              </ion-avatar>
              <ion-label class="flex-col flex">
                <div class="flex">
                  <b>{{ token?.token?.symbol }}:</b>
                  {{ formatNumber(token?.quantity, 4) }}
                </div>
                <div class="flex">
                  <span style="font-size: 0.8rem; opacity: 0.7">{{
                    token?.token?.chain
                  }}</span>
                </div>
              </ion-label>
              <span
                v-if="token?.denominatedValue?.value > 0"
                style="font-size: 0.8rem; opacity: 0.7"
              >
                {{ formatNumber(token?.denominatedValue?.value, 2) }} $
              </span>
            </ion-item>
            <ion-item v-if="alltokens.length > shownTokens.length">
              <ion-button
                @click="shownTokens = alltokens.slice(0, shownTokens.length + 10)"
                >Load More</ion-button
              >
            </ion-item>
          </ion-list>
        </ion-list>
      </template>
    </ion-content>
  </ion-page>
</template>

<script lang="ts" setup>
import { Ref, ref } from "vue";
import {
  IonContent,
  IonHeader,
  IonPage,
  IonTitle,
  IonToolbar,
  onIonViewWillEnter,
  IonItem,
  IonLabel,
  IonAvatar,
  IonList,
  IonButton,
  IonButtons,
  IonToast,
  IonLoading,
  IonIcon,
} from "@ionic/vue";
import {
  getSelectedAccount,
  copyText,
  getUrl,
  openTab,
  getSettings,
  getPrices,
  storageGet,
  storageSave,
} from "@/utils/platform";
import type { Account, Prices } from "@/extension/types";
import { formatNumber } from "@/utils/wallet";
import { getAlchemyEndpointFromChainId } from "@/utils/alchemy";
import { copyOutline, refreshOutline } from "ionicons/icons";
import BridgeIcon from "@/components/icons/Bridge.vue";

interface AssetItem {
  id: string;
  quantity: number;
  denominatedValue: {
    value: number;
  };
  token: {
    address: string;
    chain: string;
    symbol: string;
    name: string;
    decimals: number;
    project: {
      logoUrl: string | null;
      isSpam: boolean;
    };
  };
}

interface CachedAssetsEntry {
  timestamp: number;
  tokenBalances: AssetItem[];
  totalValue: number;
}

interface ChainAssetConfig {
  chainId: number;
  chainName: string;
  nativeSymbol: string;
  nativeName: string;
  priceId: string;
  nativeIcon: string;
  blockscoutSegments?: string[];
  rpcFallbackSegments?: string[];
}

const CACHE_TTL_MS = 20 * 60 * 1000;
const CACHE_STORAGE_KEY = "assetsCache";

const BRIDGE_URL = ["https://", "erc20-bridge.", "pages.", "dev/"].join("");
const COINGECKO_PRICE_BASE = [
  "https://",
  "api.",
  "coingecko.",
  "com/",
  "api/",
  "v3/",
  "simple/",
  "price",
].join("");

const CHAIN_CONFIGS: ChainAssetConfig[] = [
  {
    chainId: 1,
    chainName: "ETHEREUM",
    nativeSymbol: "ETH",
    nativeName: "Ethereum",
    priceId: "ethereum",
    nativeIcon: "eth.webp",
    blockscoutSegments: ["https://", "eth.", "blockscout.", "com/", "api/", "v2"],
  },
  {
    chainId: 8453,
    chainName: "BASE",
    nativeSymbol: "ETH",
    nativeName: "Base ETH",
    priceId: "ethereum",
    nativeIcon: "base.webp",
    blockscoutSegments: ["https://", "base.", "blockscout.", "com/", "api/", "v2"],
  },
  {
    chainId: 10,
    chainName: "OPTIMISM",
    nativeSymbol: "ETH",
    nativeName: "Optimism ETH",
    priceId: "ethereum",
    nativeIcon: "optimism.webp",
    blockscoutSegments: ["https://", "optimism.", "blockscout.", "com/", "api/", "v2"],
  },
  {
    chainId: 42161,
    chainName: "ARBITRUM",
    nativeSymbol: "ETH",
    nativeName: "Arbitrum ETH",
    priceId: "ethereum",
    nativeIcon: "arbitrum.webp",
    blockscoutSegments: ["https://", "arbitrum.", "blockscout.", "com/", "api/", "v2"],
  },
  {
    chainId: 137,
    chainName: "POLYGON",
    nativeSymbol: "POL",
    nativeName: "Polygon",
    priceId: "matic-network",
    nativeIcon: "polygon.webp",
    blockscoutSegments: ["https://", "polygon.", "blockscout.", "com/", "api/", "v2"],
  },
  {
    chainId: 100,
    chainName: "GNOSIS",
    nativeSymbol: "xDAI",
    nativeName: "Gnosis xDAI",
    priceId: "xdai",
    nativeIcon: "xdai.webp",
    blockscoutSegments: ["https://", "gnosis.", "blockscout.", "com/", "api/", "v2"],
  },
  {
    chainId: 42220,
    chainName: "CELO",
    nativeSymbol: "CELO",
    nativeName: "Celo",
    priceId: "celo",
    nativeIcon: "celo.webp",
    blockscoutSegments: ["https://", "celo.", "blockscout.", "com/", "api/", "v2"],
  },
  {
    chainId: 534351,
    chainName: "SCROLL",
    nativeSymbol: "ETH",
    nativeName: "Scroll ETH",
    priceId: "ethereum",
    nativeIcon: "scroll.webp",
    blockscoutSegments: ["https://", "scroll.", "blockscout.", "com/", "api/", "v2"],
  },
  {
    chainId: 56,
    chainName: "BNB",
    nativeSymbol: "BNB",
    nativeName: "BNB Smart Chain",
    priceId: "binancecoin",
    nativeIcon: "binance.webp",
    rpcFallbackSegments: ["https://", "bsc-dataseed1.", "binance.", "org"],
  },
];

const selectedAccount = ref({}) as Ref<Account>;
const loading = ref(true);
const isError = ref(false);
const noSelectedAccount = ref(false);
const noAssets = ref(false);
const toastState = ref(false);
const getToastRef = () => toastState;

const alltokens = ref([]) as Ref<AssetItem[]>;
const shownTokens = ref([]) as Ref<AssetItem[]>;
const assetsValue = ref({ value: 0 });

const getCachedAssets = async (
  address: string,
  allowExpired = false
): Promise<CachedAssetsEntry | null> => {
  try {
    const cacheMap = ((await storageGet(CACHE_STORAGE_KEY))?.[CACHE_STORAGE_KEY] ??
      {}) as Record<string, CachedAssetsEntry>;
    const entry = cacheMap[address.toLowerCase()];
    if (!entry) return null;
    if (!allowExpired && Date.now() - entry.timestamp > CACHE_TTL_MS) {
      return null;
    }
    return entry;
  } catch {
    return null;
  }
};

const setCachedAssets = async (
  address: string,
  data: { tokenBalances: AssetItem[]; totalValue: number }
): Promise<void> => {
  try {
    const cacheMap = ((await storageGet(CACHE_STORAGE_KEY))?.[CACHE_STORAGE_KEY] ??
      {}) as Record<string, CachedAssetsEntry>;
    cacheMap[address.toLowerCase()] = {
      timestamp: Date.now(),
      tokenBalances: data.tokenBalances,
      totalValue: data.totalValue,
    };
    await storageSave(CACHE_STORAGE_KEY, cacheMap);
  } catch {
    // Ignore storage write issues
  }
};

const fetchLivePrices = async (): Promise<Prices> => {
  try {
    const stored = await getPrices();
    if (stored && Object.keys(stored).length > 0) {
      return stored;
    }
    const ids = Array.from(new Set(CHAIN_CONFIGS.map((c) => c.priceId))).join(",");
    const res = await fetch(`${COINGECKO_PRICE_BASE}?ids=${ids}&vs_currencies=usd`);
    if (res.ok) {
      return (await res.json()) as Prices;
    }
  } catch {
    // Ignore price fetch failures and fall back to 0 USD valuation
  }
  return {};
};

const postJsonRpc = async <T>(
  endpoint: string,
  method: string,
  params: unknown[]
): Promise<T | null> => {
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method,
        params,
      }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.error) return null;
    return (json?.result ?? null) as T | null;
  } catch {
    return null;
  }
};

const fetchChainFromBlockscout = async (
  config: ChainAssetConfig,
  ownerAddress: string,
  prices: Prices
): Promise<AssetItem[] | null> => {
  if (!config.blockscoutSegments) return null;
  const baseUrl = config.blockscoutSegments.join("");

  try {
    const [addrRes, tokensRes] = await Promise.all([
      fetch([baseUrl, "/addresses/", ownerAddress].join("")),
      fetch([baseUrl, "/addresses/", ownerAddress, "/tokens?type=ERC-20"].join("")),
    ]);

    if (!addrRes.ok && !tokensRes.ok) {
      return null;
    }

    const items: AssetItem[] = [];

    if (addrRes.ok) {
      const addrData = await addrRes.json();
      const rawCoinBalance = BigInt(addrData?.coin_balance ?? "0");
      if (rawCoinBalance > 0n) {
        const quantity = Number(rawCoinBalance) / 1e18;
        const blockscoutRate = Number(addrData?.exchange_rate ?? 0);
        const fallbackRate = prices?.[config.priceId]?.usd ?? 0;
        const unitPrice = blockscoutRate > 0 ? blockscoutRate : fallbackRate;

        items.push({
          id: `${config.chainName}-NATIVE`,
          quantity,
          denominatedValue: {
            value: quantity * unitPrice,
          },
          token: {
            address: "0x0000000000000000000000000000000000000000",
            chain: config.chainName,
            symbol: config.nativeSymbol,
            name: config.nativeName,
            decimals: 18,
            project: {
              logoUrl: getUrl(`assets/chain-icons/${config.nativeIcon}`),
              isSpam: false,
            },
          },
        });
      }
    }

    if (tokensRes.ok) {
      const tokensData = await tokensRes.json();
      for (const entry of tokensData?.items ?? []) {
        const decimals = Number(entry?.token?.decimals ?? 18);
        const rawValue = entry?.value ?? "0";
        const quantity = Number(rawValue) / 10 ** decimals;
        if (quantity <= 0) continue;

        const exchangeRate = Number(entry?.token?.exchange_rate ?? 0);
        items.push({
          id: `${config.chainName}-${entry?.token?.address ?? Math.random()}`,
          quantity,
          denominatedValue: {
            value: quantity * exchangeRate,
          },
          token: {
            address: entry?.token?.address ?? "",
            chain: config.chainName,
            symbol: entry?.token?.symbol ?? "UNKNOWN",
            name: entry?.token?.name ?? "Unknown Token",
            decimals,
            project: {
              logoUrl: entry?.token?.icon_url ?? null,
              isSpam: false,
            },
          },
        });
      }
    }

    return items;
  } catch {
    return null;
  }
};

const fetchChainFromAlchemy = async (
  config: ChainAssetConfig,
  ownerAddress: string,
  alchemyKey: string,
  prices: Prices
): Promise<AssetItem[] | null> => {
  const endpoint = getAlchemyEndpointFromChainId(config.chainId, alchemyKey);
  if (!endpoint) return null;

  try {
    const [nativeHex, tokenResp] = await Promise.all([
      postJsonRpc<string>(endpoint, "eth_getBalance", [ownerAddress, "latest"]),
      postJsonRpc<{
        tokenBalances?: Array<{ contractAddress: string; tokenBalance: string }>;
      }>(endpoint, "alchemy_getTokenBalances", [ownerAddress, "erc20"]),
    ]);

    if (!nativeHex && !tokenResp) return null;

    const items: AssetItem[] = [];

    if (nativeHex) {
      const rawNative = BigInt(nativeHex);
      if (rawNative > 0n) {
        const quantity = Number(rawNative) / 1e18;
        const unitPrice = prices?.[config.priceId]?.usd ?? 0;

        items.push({
          id: `${config.chainName}-NATIVE`,
          quantity,
          denominatedValue: {
            value: quantity * unitPrice,
          },
          token: {
            address: "0x0000000000000000000000000000000000000000",
            chain: config.chainName,
            symbol: config.nativeSymbol,
            name: config.nativeName,
            decimals: 18,
            project: {
              logoUrl: getUrl(`assets/chain-icons/${config.nativeIcon}`),
              isSpam: false,
            },
          },
        });
      }
    }

    const nonZeroTokens = (tokenResp?.tokenBalances ?? [])
      .filter((t) => {
        try {
          return BigInt(t.tokenBalance) > 0n;
        } catch {
          return false;
        }
      })
      .slice(0, 25);

    const tokenItems = await Promise.all(
      nonZeroTokens.map(async (t) => {
        const meta = await postJsonRpc<{
          name?: string;
          symbol?: string;
          decimals?: number;
          logo?: string;
        }>(endpoint, "alchemy_getTokenMetadata", [t.contractAddress]);

        const decimals = typeof meta?.decimals === "number" ? meta.decimals : 18;
        const quantity = Number(BigInt(t.tokenBalance)) / 10 ** decimals;
        if (quantity <= 0) return null;

        return {
          id: `${config.chainName}-${t.contractAddress}`,
          quantity,
          denominatedValue: {
            value: 0,
          },
          token: {
            address: t.contractAddress,
            chain: config.chainName,
            symbol: meta?.symbol ?? "ERC20",
            name: meta?.name ?? t.contractAddress,
            decimals,
            project: {
              logoUrl: meta?.logo ?? null,
              isSpam: false,
            },
          },
        } as AssetItem;
      })
    );

    for (const item of tokenItems) {
      if (item) items.push(item);
    }

    return items;
  } catch {
    return null;
  }
};

const fetchNativeRpcFallback = async (
  config: ChainAssetConfig,
  ownerAddress: string,
  prices: Prices
): Promise<AssetItem[] | null> => {
  if (!config.rpcFallbackSegments) return null;
  const rpcUrl = config.rpcFallbackSegments.join("");
  const nativeHex = await postJsonRpc<string>(rpcUrl, "eth_getBalance", [
    ownerAddress,
    "latest",
  ]);
  if (!nativeHex) return null;

  const rawNative = BigInt(nativeHex);
  if (rawNative <= 0n) return [];

  const quantity = Number(rawNative) / 1e18;
  const unitPrice = prices?.[config.priceId]?.usd ?? 0;

  return [
    {
      id: `${config.chainName}-NATIVE`,
      quantity,
      denominatedValue: {
        value: quantity * unitPrice,
      },
      token: {
        address: "0x0000000000000000000000000000000000000000",
        chain: config.chainName,
        symbol: config.nativeSymbol,
        name: config.nativeName,
        decimals: 18,
        project: {
          logoUrl: getUrl(`assets/chain-icons/${config.nativeIcon}`),
          isSpam: false,
        },
      },
    },
  ];
};

const getWalletAssets = async (ownerAddress: string) => {
  const [settings, prices] = await Promise.all([getSettings(), fetchLivePrices()]);
  const alchemyKey = settings?.assetTransactionSimulationAlchemyKey?.trim() ?? "";

  let successfulChains = 0;

  const chainResults = await Promise.all(
    CHAIN_CONFIGS.map(async (config) => {
      const blockscoutResult = await fetchChainFromBlockscout(
        config,
        ownerAddress,
        prices
      );
      if (blockscoutResult !== null) {
        successfulChains++;
        return blockscoutResult;
      }

      if (alchemyKey) {
        const alchemyResult = await fetchChainFromAlchemy(
          config,
          ownerAddress,
          alchemyKey,
          prices
        );
        if (alchemyResult !== null) {
          successfulChains++;
          return alchemyResult;
        }
      }

      if (config.rpcFallbackSegments) {
        const nativeFallback = await fetchNativeRpcFallback(config, ownerAddress, prices);
        if (nativeFallback !== null) {
          successfulChains++;
          return nativeFallback;
        }
      }

      return [];
    })
  );

  if (successfulChains === 0) {
    return null;
  }

  const combined = chainResults
    .flat()
    .filter((token) => token.quantity > 0 && !token.token.project.isSpam)
    .sort((a, b) => {
      if (b.denominatedValue.value !== a.denominatedValue.value) {
        return b.denominatedValue.value - a.denominatedValue.value;
      }
      return b.quantity - a.quantity;
    });

  const totalValue = combined.reduce(
    (sum, token) => sum + (token.denominatedValue.value || 0),
    0
  );

  return {
    tokenBalances: combined,
    totalValue,
  };
};

const applyAssetResult = (data: { tokenBalances: AssetItem[]; totalValue: number }) => {
  if (data.tokenBalances.length > 0) {
    alltokens.value = data.tokenBalances;
    shownTokens.value = alltokens.value.slice(0, 10);
    assetsValue.value = { value: data.totalValue };
    noAssets.value = false;
  } else {
    alltokens.value = [];
    shownTokens.value = [];
    assetsValue.value = { value: 0 };
    noAssets.value = true;
  }
};

const loadAssets = async (forceRefresh = false) => {
  loading.value = true;
  isError.value = false;
  noAssets.value = false;
  noSelectedAccount.value = false;

  selectedAccount.value = await getSelectedAccount();

  if (!selectedAccount.value?.address) {
    noSelectedAccount.value = true;
    loading.value = false;
    return;
  }

  const address = selectedAccount.value.address;

  if (!forceRefresh) {
    const freshCache = await getCachedAssets(address, false);
    if (freshCache) {
      applyAssetResult(freshCache);
      loading.value = false;
      return;
    }
  }

  const result = await getWalletAssets(address);

  if (!result) {
    const staleCache = await getCachedAssets(address, true);
    if (staleCache) {
      applyAssetResult(staleCache);
    } else {
      isError.value = true;
    }
    loading.value = false;
    return;
  }

  await setCachedAssets(address, result);
  applyAssetResult(result);
  loading.value = false;
};

onIonViewWillEnter(async () => {
  await loadAssets(false);
});
</script>

<style lang="scss" scoped>
.bridge-button {
  padding-top: 0.5rem;
  padding-bottom: 0.6rem;
  margin-top: 0.25rem;
  margin-bottom: 0.25rem;
  border-radius: 0.5rem;
  width: 100%;
  font-size: 0.9rem;
  line-height: 1.2rem;
  font-weight: 500;
  text-align: center;
  color: #fff;
  background-color: #312e81;
  padding-right: 1rem;
  padding-left: 1rem;
  box-shadow: 0 1px 3px #0000001a, 0 1px 2px #0000000f;

  svg {
    margin-right: 0.3rem;
    top: 0.3rem;
    display: inline-block;
    width: 1.3rem;
    position: relative;
  }
}

.bridge-button:hover {
  background-color: #37368f;
  transform: scale(1.05);
  transition: all 0.3s;
}

.warn-msg {
  text-align: center;
  font-size: 1.1rem;
  margin-top: 2.5rem;
}
</style>
