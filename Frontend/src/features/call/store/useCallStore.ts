import { create } from "zustand";
import type { Call } from "@/shared/types/call";

interface CallState {
    incomingCall: Call | null;
    setIncomingCall: (call: Call | null) => void;
    clearIncomingCall: () => void;
}

export const useCallStore = create<CallState>((set) => ({
    incomingCall: null,
    setIncomingCall: (call) => set({ incomingCall: call }),
    clearIncomingCall: () => set({ incomingCall: null }),
}));
