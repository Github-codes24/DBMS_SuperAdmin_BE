// utils/httpError.ts
export function httpError(statusCode, code, message) {
    return Object.assign(new Error(message), { statusCode, code });
}
export function isDuplicateKey(e) {
    return typeof e === "object" && e !== null && e.code === 11000;
}
