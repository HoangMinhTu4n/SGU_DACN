/** STUN public + TURN tuỳ cấu hình env. Secret TURN phải đến từ backend ở bước sau (B0.7). */
export const getIceServers = (): RTCIceServer[] => {
    const servers: RTCIceServer[] = [
        {
            urls: [
                "stun:stun.l.google.com:19302",
                "stun:stun1.l.google.com:19302",
            ],
        },
    ];

    const turnUrlsRaw = import.meta.env.VITE_TURN_URL as string | undefined;
    const turnUsername = import.meta.env.VITE_TURN_USERNAME as string | undefined;
    const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL as string | undefined;

    if (turnUrlsRaw && turnUsername && turnCredential) {
        const turnUrls = turnUrlsRaw
            .split(",")
            .map((url) => url.trim())
            .filter(Boolean);

        turnUrls.forEach((url) => {
            servers.push({ urls: url, username: turnUsername, credential: turnCredential });
        });
    }

    return servers;
};
