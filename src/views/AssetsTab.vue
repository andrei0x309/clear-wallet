<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-title>Assets</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-loading
        :is-open="loading"
        cssClass="my-custom-class"
        message="Please wait..."
        :key="`k${loading}`"
      >
      </ion-loading>
      <ion-toast
        position="top"
        :is-open="toastState"
        @didDismiss="toastState = false"
        message="Copied to clipboard"
        :duration="1500"
      ></ion-toast>
      <template v-if="selectedAccount">
        <ion-item>
          <ion-label style="text-align: center"
            >Assets for: {{ selectedAccount?.name }}</ion-label
          >
        </ion-item>
        <ion-item
          button
          @click="selectedAccount && copyText(selectedAccount.address, getToastRef())"
        >
          <p style="font-size: 0.7rem">{{ selectedAccount?.address }}</p>
          <ion-icon style="margin-left: 0.5rem" :icon="copyOutline"></ion-icon>
        </ion-item>
        <ion-item v-if="assetsValue?.value">
          <ion-list style="width: 100%; display: grid; justify-content: center">
            <ion-item
              ><b>Total Value:&nbsp;</b>
              <span style="color: #ffcc00; font-size: 0.9rem">
                {{ formatNumber(assetsValue.value, 2) }} $</span
              ></ion-item
            >
            <ion-item v-if="changePercent != null"
              ><b>24H Change:&nbsp;</b>
              <arrow-up v-if="changePercent > 0" />
              <arrow-down v-else />
              <span
                :style="`font-size: 0.9rem;color: ${
                  changePercent > 0 ? '#33cc33' : '#ff5050'
                }`"
              >
                {{ formatNumber(changePercent, 2) }}%</span
              ></ion-item
            >
          </ion-list>
        </ion-item>
      </template>
      <ion-item>
        <div style="display: flex; flex-direction: column; margin: auto">
          <button
            alt="ERC20 Bridge"
            @click="openTab('https://erc20-bridge.pages.dev/')"
            class="bridge-button"
          >
            <bridge-icon />
            Community ERC20 Bridge
          </button>
        </div>
      </ion-item>
      <template v-if="!loading && !selectedAccount && !isError">
        <p class="warn-msg">
          No account selected, please select an account to see assets.
        </p>
      </template>
      <template v-else-if="isError">
        <p class="warn-msg">
          Assets info could not be retrieved because of an http error, API down or
          conectivity issues.
        </p>
      </template>
      <template v-else-if="!loading && !portfolio">
        <p class="warn-msg">No know assets found for this wallet address.</p>
      </template>
      <template v-else-if="portfolio">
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
                <a
                  v-if="usdcMarketUrl(token.token)"
                  :href="usdcMarketUrl(token.token)"
                  target="_blank"
                  rel="noopener noreferrer"
                  style="font-size: 0.8rem"
                >Aave market on Bitpont ↗</a>
              </ion-label
              ><span style="font-size: 0.8rem; opacity: 0.7"
                >{{ formatNumber(token?.denominatedValue?.value, 2) }} $</span
              >
            </ion-item>
            <ion-item v-if="alltokens.length > shownTokens.length">
              <ion-button
                @click="visibleCount += 10"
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
import { computed, ref } from "vue";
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
  IonToast,
  IonLoading,
  IonIcon,
} from "@ionic/vue";
import { getSelectedAccount, copyText, getUrl, openTab } from "@/utils/platform";
import type { UniSwapPortfolioResponse } from "@/extension/types";
import { useAssetPortfolio } from "@/composables/useAssetPortfolio";
import { usdcMarketUrl } from "@/utils/usdc-market";
import { formatNumber } from "@/utils/wallet";
import ArrowDown from "@/components/icons/ArrowDown.vue";
import ArrowUp from "@/components/icons/ArrowUp.vue";
import { copyOutline } from "ionicons/icons";
import BridgeIcon from "@/components/icons/Bridge.vue";

const toastState = ref(false);
const getToastRef = () => toastState;

const UNISWAP_API_ENDPOINT = "https://interface.gateway.uniswap.org/v1/graphql";

const getUniwapAssets = async (ownerAddress: string) => {
  const headers = {
    "user-agent": "Desktop",
    accept: "*/*",
    "accept-encoding": "gzip, deflate, br",
    "accept-language": "en-US,en;q=0.9",
    "content-type": "application/json",
    dnt: "1",
    "Content-Type": "application/json",
    origin: "https://app.uniswap.org",
    referer: "https://app.uniswap.org/",
    "sec-fetch-dest": "empty",
    "sec-fetch-mode": "cors",
    "sec-fetch-site": "same-site",
    "sec-gpc": "1",
  };

  const query = {
    operationName: "PortfolioBalancesWeb",
    variables: {
      includeSmallBalances: false,
      includeSpamTokens: false,
      ownerAddress,
      chains: [
        "ETHEREUM",
        "OPTIMISM",
        "BNB",
        "POLYGON",
        "ZKSYNC",
        "BASE",
        "ARBITRUM",
        "CELO",
        "AVALANCHE",
        "BLAST",
        "ZORA",
      ],
    },
    query:
      "query PortfolioBalancesWeb($ownerAddress: String!, $chains: [Chain!]!, $includeSmallBalances: Boolean = false, $includeSpamTokens: Boolean = false) {\n  portfolios(\n    ownerAddresses: [$ownerAddress]\n    chains: $chains\n    valueModifiers: [{ownerAddress: $ownerAddress, includeSpamTokens: $includeSpamTokens, includeSmallBalances: $includeSmallBalances}]\n  ) {\n    id\n    tokensTotalDenominatedValue {\n      id\n      value\n      __typename\n    }\n    tokensTotalDenominatedValueChange(duration: DAY) {\n      absolute {\n        id\n        value\n        __typename\n      }\n      percentage {\n        id\n        value\n        __typename\n      }\n      __typename\n    }\n    tokenBalances {\n      ...PortfolioTokenBalanceParts\n      __typename\n    }\n    __typename\n  }\n}\n\nfragment PortfolioTokenBalanceParts on TokenBalance {\n  id\n  quantity\n  denominatedValue {\n    id\n    currency\n    value\n    __typename\n  }\n  token {\n    ...SimpleTokenDetails\n    id\n    address\n    chain\n    symbol\n    name\n    decimals\n    standard\n    project {\n      id\n      name\n      logo {\n        id\n        url\n        __typename\n      }\n      safetyLevel\n      logoUrl\n      isSpam\n      __typename\n    }\n    __typename\n  }\n  tokenProjectMarket {\n    id\n    pricePercentChange(duration: DAY) {\n      id\n      value\n      __typename\n    }\n    tokenProject {\n      id\n      logoUrl\n      isSpam\n      __typename\n    }\n    __typename\n  }\n  __typename\n}\n\nfragment SimpleTokenDetails on Token {\n  id\n  address\n  chain\n  symbol\n  name\n  decimals\n  standard\n  project {\n    id\n    name\n    logo {\n      id\n      url\n      __typename\n    }\n    safetyLevel\n    logoUrl\n    isSpam\n    __typename\n  }\n  __typename\n}",
  };

  const req = await fetch(UNISWAP_API_ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify(query),
  });

  if (!req.ok) {
    return null;
  }

  const res = await req.json();
  return res as UniSwapPortfolioResponse;
};

const { selectedAccount, portfolio, loading, isError, refresh } =
  useAssetPortfolio(getSelectedAccount, getUniwapAssets);
const assetsValue = computed(() => portfolio.value?.tokensTotalDenominatedValue);
const changePercent = computed(
  () => portfolio.value?.tokensTotalDenominatedValueChange?.percentage?.value
);
const visibleCount = ref(10);
const alltokens = computed(() =>
  portfolio.value?.tokenBalances?.filter(
    (token) => token.denominatedValue && token.token?.project && !token.token.project.isSpam
  ) ?? []
);
const shownTokens = computed(() => alltokens.value.slice(0, visibleCount.value));

onIonViewWillEnter(() => {
  visibleCount.value = 10;
  return refresh();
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
