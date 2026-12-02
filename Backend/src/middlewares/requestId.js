import crypto from "node:crypto";
import { requestContext } from "../libs/requestContext.js";

// Gắn requestId cho mỗi request, trả về header X-Request-Id, và đưa vào
// AsyncLocalStorage để logger tự đính kèm.
export const requestId = (req, res, next) => {
    const incoming = req.headers["x-request-id"];
    const id = (typeof incoming === "string" && incoming.length > 0 && incoming.length <= 200)
        ? incoming
        : crypto.randomUUID();

    req.id = id;
    res.setHeader("X-Request-Id", id);
    requestContext.run({ requestId: id }, () => next());
};
