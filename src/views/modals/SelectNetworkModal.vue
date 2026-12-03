<template>
  <ion-modal :is-open="networksModal" @didPresent="networkModalPresented">
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-button @click="networksModal = false">Close</ion-button>
        </ion-buttons>
        <ion-title>Select Network</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-list style="margin-bottom: 4rem">
        <ion-radio-group :value="selectedNetwork?.chainId">
          <ion-list-header>
            <ion-searchbar
              ref="networkSearchBar"
              autocomplete="off"
              :autocorrect="false"
              :clear-input="false"
              :clear-on-edit="false"
              :spellcheck="false"
              :tabindex="0"
              placeholder="search..."
              @ionInput="searchNetwork"
            ></ion-searchbar>
          </ion-list-header>

          <ion-list class="ion-padding">
            <ion-item
              v-for="network of filtredNetworks"
              :key="network.chainId"
              class="no-inner-border"
              style="
                padding: 0.4rem;
                border-bottom: 1px solid rgb(from var(--ion-color-primary) r g b / 0.2);
              "
            >
              <ion-radio
                @click="changeSelectedNetwork(network.chainId)"
                :value="network.chainId"
                :aria-label="network.name"
                slot="start"
                labelPlacement="start"
                mode="ios"
                justify="space-between"
                color="warning"
              >
                <div>
                  <ion-avatar
                    v-if="(allTemplateNets as any)[network.chainId]?.icon"
                    class="network-icon"
                  >
                    <img
                      :alt="selectedNetwork?.name"
                      :src="getUrl('assets/chain-icons/' + (allTemplateNets as any)[network.chainId]?.icon)"
                    />
                  </ion-avatar>
                  <ion-avatar v-else class="network-icon">
                    <GenericBlockChain />
                  </ion-avatar>
                  {{
                    (network.name?.length || 0) > 18
                      ? (network.name || "").slice(0, 15) + "..."
                      : network.name
                  }}&nbsp;
                  <span style="opacity: 0.7; font-size: 0.7rem">
                    ({{ network.chainId }})
                  </span>
                </div>
                <div>
                  <ion-text style="opacity: 0.9; font-size: 0.85rem">RPC:&nbsp;</ion-text>
                  <ion-text style="opacity: 0.8; font-size: 0.75rem">{{
                    network.rpc.replace("https://", "").replace("http://", "")
                  }}</ion-text>
                </div>
              </ion-radio>
            </ion-item>
          </ion-list>
        </ion-radio-group>
      </ion-list>
    </ion-content>
  </ion-modal>
</template>

<script lang="ts" setup>
import { type Ref, ref } from "vue";
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonItem,
  IonButton,
  IonModal,
  IonRadioGroup,
  IonRadio,
  IonButtons,
  IonList,
  IonListHeader,
  IonText,
  IonSearchbar,
} from "@ionic/vue";
import { triggerListener } from "@/extension/listeners";
import GenericBlockChain from "@/components/icons/GenericBlockChain.vue";
import {
  replaceNetworks,
  getUrl,
  saveSelectedNetwork,
  numToHexStr,
} from "@/utils/platform";
import type { Network, Account, Networks } from "@/extension/types";


const props = defineProps<{ refs: () => {
  allTemplateNets: {
    [key: number]: Network;
},
  networks: Ref<Networks>,
  selectedNetwork: Ref<Network> | Ref<null>,
  networksModal: Ref<boolean>
  loadRPCPerformance: () => void
}}>();

const networkSearchBar = ref<InstanceType<typeof IonSearchbar> | null>(null);

const {
  allTemplateNets,
  networks,
  selectedNetwork,
  networksModal,
  loadRPCPerformance,
} = props.refs();

const filtredNetworks = ref(networks?.value ?? {}) as Ref<Networks>;


const changeSelectedNetwork = async (chainId: number) => {
  if (chainId in networks.value) {
    await saveSelectedNetwork(networks.value[chainId]);
    await replaceNetworks(
      Object.assign({ [chainId]: networks.value[chainId] }, networks.value)
    );
    selectedNetwork.value = networks.value[chainId];
    triggerListener("chainChanged", numToHexStr(chainId));
  }

  loadRPCPerformance();

  networksModal.value = false;
};

const searchNetwork = (e: any) => {
  const text = e.target.value;
  if (text) {
    const filtred = Object.keys(networks.value).reduce((acc: Networks, key: string) => {
      if (
        networks.value[Number(key)].name.toLowerCase().includes(text.toLowerCase()) ||
        networks.value[Number(key)].rpc.toLowerCase().includes(text.toLowerCase()) ||
        networks.value[Number(key)].chainId.toString().includes(text)
      ) {
        acc[Number(key)] = networks.value[Number(key)];
      }
      return acc;
    }, {} as Networks);
    filtredNetworks.value = filtred;
  } else {
    filtredNetworks.value = networks.value;
  }
};

const networkModalPresented = () => {
  if (networkSearchBar.value) {
    networkSearchBar?.value?.$el?.setFocus?.();
  }
};
</script>

<style scoped>
.network-icon {
  margin-right: 0.2rem;
  margin-left: 0.2rem;
  width: 1.4rem;
  height: 1.4rem;
  margin-bottom: 0.5rem;
  display: inline-block;
  position: relative;
  top: 0.3rem;
}
</style>
