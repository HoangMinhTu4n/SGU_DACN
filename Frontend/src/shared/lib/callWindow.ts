declare global {
    interface Window {
        __joychatCallWindow?: Window | null;
    }
}

const resolveAppUrl = (url: string) => {
    // giữ nguyên nếu đã là absolute URL
    if (/^https?:\/\//i.test(url)) {
        return url;
    }

    const baseUrl = import.meta.env.BASE_URL ?? "/";
    const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    const normalizedPath = url.startsWith("/") ? url.slice(1) : url;

    return new URL(`${normalizedBase}${normalizedPath}`, window.location.origin).toString();
};

export const openCallWindow = (url: string) => {
    const targetUrl = resolveAppUrl(url);
    const features = "width=1200,height=800";
    const existing = window.__joychatCallWindow;

    if (existing && !existing.closed) {
        existing.focus();
        existing.location.href = targetUrl;
        return existing;
    }

    const newWindow = window.open(targetUrl, "call_window", features);
    window.__joychatCallWindow = newWindow;
    return newWindow;
};
