import { randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";

const requestStore = new AsyncLocalStorage();

export function formatClientIp(rawIp) {
    if (!rawIp || typeof rawIp !== "string") return null;
    const first = rawIp.split(",")[0].trim();
    if (!first) return null;
    if (first === "::1" || first === "::ffff:127.0.0.1") return "127.0.0.1";
    if (first.startsWith("::ffff:")) return first.slice(7);
    return first;
}

export function formatUserAgent(ua) {
    if (!ua || typeof ua !== "string") return null;
    const s = ua.trim();
    if (!s) return null;
    let browser = "Unknown Browser";
    if (/Edg\//i.test(s)) browser = "Edge";
    else if (/OPR\/|Opera/i.test(s)) browser = "Opera";
    else if (/Chrome\//i.test(s) && !/Chromium/i.test(s)) browser = "Chrome";
    else if (/Firefox\//i.test(s)) browser = "Firefox";
    else if (/Safari\//i.test(s) && !/Chrome/i.test(s)) browser = "Safari";
    else if (/PostmanRuntime/i.test(s)) browser = "Postman";
    else if (/curl/i.test(s)) browser = "cURL";

    let os = "Unknown OS";
    if (/Windows NT/i.test(s)) os = "Windows";
    else if (/Mac OS X|Macintosh/i.test(s)) os = "macOS";
    else if (/Android/i.test(s)) os = "Android";
    else if (/iPhone|iPad|iOS/i.test(s)) os = "iOS";
    else if (/Linux/i.test(s)) os = "Linux";

    if (browser === "Unknown Browser" && os === "Unknown OS") {
        return s.length > 80 ? `${s.slice(0, 77)}...` : s;
    }
    return `${browser} on ${os}`;
}

export function getRequestMeta() {
    return requestStore.getStore() || { requestId: null, ip: null, device: null };
}

export const requestContext = (req, res, next) => {
    const incomingId = req.get("x-request-id");
    // Accept only a short, safe request ID; otherwise generate our own.
    const isSafeId = incomingId !== undefined &&
        incomingId.length <= 128 &&
        /^[a-zA-Z0-9._-]+$/.test(incomingId);
    const requestId = isSafeId ? incomingId : randomUUID();
    res.locals.requestId = requestId;
    res.setHeader("X-Request-ID", requestId);

    const rawIp = req.get("x-forwarded-for") || req.ip || req.socket?.remoteAddress || null;
    const ip = formatClientIp(rawIp);
    const device = formatUserAgent(req.get("user-agent"));

    requestStore.run({ requestId, ip, device }, () => next());
};
