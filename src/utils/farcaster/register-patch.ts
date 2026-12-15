export const registerFarcasterFetchPatch = async () => {
  try {
    const existing = await chrome.scripting.getRegisteredContentScripts({
      ids: ['fc-onboarding-patch'],
    });

    if (existing.length > 0) {
      return;
    }

    await chrome.scripting.registerContentScripts([
      {
        id: 'fc-onboarding-patch',
        matches: ['https://farcaster.xyz/*'],
        js: ['src/extension/farcaster/fetch-patch.js'],
        runAt: 'document_start',
        world: 'MAIN',
        persistAcrossSessions: true,
      },
    ]);
  } catch (e) {
    console.info('Failed to register Farcaster fetch patch:', e);
  }
};