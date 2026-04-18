declare global {
    interface Window {
        __joychatCallWindow?: Window | null;
    }
}

export const openCallWindow = (url: string) => {
    const features = "width=1200,height=800";
    const existing = window.__joychatCallWindow;

    if (existing && !existing.closed) {
        existing.focus();
        existing.location.href = url;
        return existing;
    }

    const newWindow = window.open(url, "call_window", features);
    window.__joychatCallWindow = newWindow;
    return newWindow;
};
