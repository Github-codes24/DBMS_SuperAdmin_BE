import { apiManager } from "../utils/api-manager.util.js";
// export const notFound: RequestHandler = (req, res) => {
//   apiManager.failure(
//     res,
//     `Route not found: ${req.method} ${req.path}`,
//     404,
//     "ROUTE_NOT_FOUND",
//   );
// };
export const notFound = (req, res) => {
    // console.log("[NOT FOUND]", {
    //   requestId: res.locals.requestId,
    //   method: req.method,
    //   url: req.originalUrl,
    // });
    return apiManager.failure(res, `Route not found: ${req.method} ${req.path}`, 404, "ROUTE_NOT_FOUND");
};
