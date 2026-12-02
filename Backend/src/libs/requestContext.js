// AsyncLocalStorage giữ requestId theo luồng request để logger tự gắn.
import { AsyncLocalStorage } from "node:async_hooks";

export const requestContext = new AsyncLocalStorage();
