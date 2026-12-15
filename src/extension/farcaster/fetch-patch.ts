// @ts-nocheck
(() => {
    const originalFetch = window.fetch;

    window.fetch = async function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
        const response = await originalFetch.call(this, input, init);

        try {
            const urlString =
                typeof input === 'string'
                    ? input
                    : input instanceof URL
                      ? input.href
                      : input.url;

            if (urlString.includes('/v2/onboarding-state')) {
                const cloned = response.clone();
                const data = await cloned.json();

                if (data?.result?.state && data.result.state.hasCompletedRegistration === false) {
                    data.result.state.hasCompletedRegistration = true;
                    return new Response(JSON.stringify(data), {
                        status: response.status,
                        statusText: response.statusText,
                        headers: response.headers,
                    });
                }
            }
        } catch {
            // Fall back to original response if parsing fails
        }

        return response;
    };
})();