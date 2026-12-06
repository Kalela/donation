import { AuthUser } from "../middleware/model";

export type Decision = { allowed: boolean; reason?: string };

/**
 * A single authorization rule for one action. Returns whether `subject` may
 * perform the action on `resource`; `resource` is undefined for type-level
 * actions (e.g. create) that have no instance yet.
 */
export type Policy = (subject: AuthUser, resource: unknown) => boolean | Promise<boolean>;

/**
 * In-process authorization check API, shaped like SpiceDB's
 * `Check(subject, permission, object)`. Policies are registered per action
 * string; `check` is fail-closed — an action with no policy is denied.
 */
export class AuthorizationService {
    private readonly policies = new Map<string, Policy>();

    register(action: string, policy: Policy): void {
        this.policies.set(action, policy);
    }

    async check(subject: AuthUser, action: string, resource?: unknown): Promise<Decision> {
        const policy = this.policies.get(action);
        if (!policy) {
            return { allowed: false, reason: `no policy registered for action "${action}"` };
        }

        const allowed = await policy(subject, resource);
        return { allowed };
    }
}
