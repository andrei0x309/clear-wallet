import { ref, shallowRef } from "vue";
import type { Contact, UniSwapPortfolioResponse } from "@/extension/types";

type Portfolio = UniSwapPortfolioResponse["data"]["portfolios"][number];

export function useAssetPortfolio(
  getAccount: () => Promise<Contact | null>,
  getAssets: (address: string) => Promise<UniSwapPortfolioResponse | null>
) {
  const selectedAccount = shallowRef<Contact>();
  const portfolio = shallowRef<Portfolio>();
  const loading = ref(true);
  const isError = ref(false);
  let latest = 0;

  // Ionic reuses the tab. Clear balances and market links before either read.
  const refresh = async () => {
    const request = ++latest;
    selectedAccount.value = undefined;
    portfolio.value = undefined;
    loading.value = true;
    isError.value = false;

    try {
      const account = await getAccount();
      if (request !== latest || !account) return;
      selectedAccount.value = { name: account.name, address: account.address };

      const result = await getAssets(account.address);
      if (request !== latest) return;
      if (!result) {
        isError.value = true;
        return;
      }
      portfolio.value = result.data?.portfolios?.[0];
    } catch {
      if (request === latest) isError.value = true;
    } finally {
      if (request === latest) loading.value = false;
    }
  };

  return { selectedAccount, portfolio, loading, isError, refresh };
}
