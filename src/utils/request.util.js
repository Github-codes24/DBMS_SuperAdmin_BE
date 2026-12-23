import { httpError } from "./http-error.util.js";
export const actorId = (req) => String(req.user?._id ?? req.user?.id);
/** Always returns a single string, whatever the Express typings say. */
// function param   
export function param(req, name) {
    const v = req.params[name];
    const s = Array.isArray(v) ? v[0] : v;
    if (!s)
        throw httpError(400, "MISSING_PARAM", `Missing ${name}`);
    return s;
}
