import { Request, Response, NextFunction, RequestHandler } from "express";
import { authorizer } from "../authorization";

declare global {
    namespace Express {
        interface Request {
            resource?: unknown
        }
    }
}

type ResourceLoader = (req: Request) => Promise<unknown | null>;

/**
 * Resource-based authorization guard. Runs after `verifyToken`: resolves the
 * target resource (when a loader is given), asks the authorizer whether the
 * authenticated subject may perform `action` on it, and stashes the loaded
 * resource on `req.resource` so the handler need not reload it.
 *
 * @param notFoundMessage body message when the loader finds nothing (404);
 *   lets a route preserve its existing not-found contract.
 */
export const authorize = (
    action: string,
    loadResource?: ResourceLoader,
    notFoundMessage = "Resource not found",
): RequestHandler => {
    return async (req: Request, res: Response, next: NextFunction) => {
        if (!req.user) {
            return res.status(401).json({ message: "Unauthorized access" });
        }

        let resource: unknown;
        if (loadResource) {
            resource = await loadResource(req);
            if (resource === null || resource === undefined) {
                return res.status(404).json({ message: notFoundMessage });
            }
        }

        const decision = await authorizer.check(req.user, action, resource);
        if (!decision.allowed) {
            return res.status(403).json({ message: "Access denied" });
        }

        req.resource = resource;
        next();
    };
};
