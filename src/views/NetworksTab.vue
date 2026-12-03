<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="end">
          <router-link to="/tabs/add-network">
            <ion-button>
              <ion-icon slot="icon-only" :icon="addCircleOutline"></ion-icon>
            </ion-button>
          </router-link>
        </ion-buttons>
        <ion-title>Networks</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-searchbar
        v-model="searchQuery"
        placeholder="Search networks"
        aria-label="Search networks"
      ></ion-searchbar>

      <ion-item
        v-if="loading || Object.keys(networks).length < 1"
        class="no-inner-border"
      >
        <ion-label>No EVM Networks found</ion-label>
        <ion-button @click="goToAddNetwork">Add Network</ion-button>
      </ion-item>

      <ion-list>
        <ion-item
          class="no-inner-border"
          v-for="network of filteredNetworks"
          :key="network.chainId"
        >
          <ion-avatar
            v-if="(allTemplateNets as any)[network.chainId]?.icon"
            style="margin-right: 1rem; width: 1.6rem; height: 1.6rem"
          >
            <img
              :alt="network.name"
              :src="getUrl('assets/chain-icons/' + (allTemplateNets as any)[network.chainId].icon)"
            />
          </ion-avatar>
          <ion-avatar v-else style="margin-right: 1rem; width: 1.6rem; height: 1.6rem">
            <GenericBlockChain />
          </ion-avatar>
          <div style="display: flex; flex-direction: column; max-width: 7rem">
            <ion-label style="font-size: 0.9rem">
              {{ network.name }}
            </ion-label>
            <ion-label style="font-size: 0.82rem; opacity: 0.8">
              ID: {{ network.chainId }}
            </ion-label>
          </div>
          <ion-item style="margin-left: auto; font-size: 0.9rem">
            <ion-chip color="primary" @click="editNetwork(network.chainId)" button
              >Edit</ion-chip
            >
            <ion-chip color="primary" @click="deleteNetwork(network.chainId)" button
              >Delete</ion-chip
            >
          </ion-item>
        </ion-item>
      </ion-list>
      <ion-item
        v-if="!loading && Object.keys(networks).length > 0 && filteredNetworks.length === 0"
        class="no-inner-border"
      >
        <ion-label>No networks match your search</ion-label>
      </ion-item>
    </ion-content>
  </ion-page>
</template>

<script lang="ts" setup>
import { computed, ref, Ref } from "vue";
import { getNetworks, getUrl, replaceNetworks } from "@/utils/platform";
import {
  IonContent,
  IonHeader,
  IonPage,
  IonTitle,
  IonToolbar,
  IonIcon,
  IonList,
  IonItem,
  IonLabel,
  IonChip,
  IonButtons,
  IonButton,
  IonSearchbar,
  onIonViewWillEnter,
  IonAvatar,
} from "@ionic/vue";
import { allTemplateNets } from "@/utils/networks";
import { addCircleOutline } from "ionicons/icons";
import router from "@/router/index";
import type { Networks } from "@/extension/types";
import GenericBlockChain from "@/components/icons/GenericBlockChain.vue";

const networks = ref({}) as Ref<Networks>;
const loading = ref(true);
const searchQuery = ref("");
const filteredNetworks = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  return Object.values(networks.value).filter((network) => {
    return [network.name, network.chainId, network.rpc, network.symbol]
      .some((value) => String(value ?? "").toLowerCase().includes(query));
  });
});

const loadData = () => {
  const pAccounts = getNetworks();
  void Promise.all([pAccounts]).then((res) => {
    networks.value = res[0];
    loading.value = false;
  });
};

const deleteNetwork = async (chainId: number) => {
  loading.value = true;
  delete networks.value[chainId];
  await replaceNetworks(networks.value);
  loading.value = false;
};

const editNetwork = (chainId: number) => {
  router.push(`add-network/edit/${chainId}`);
};

const goToAddNetwork = () => {
  router.push("/tabs/add-network");
};

onIonViewWillEnter(() => {
  loadData();
});
</script>
