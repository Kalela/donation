import { AuthorizationService } from "./authorization-service";
import { registerAccountPolicies } from "./account-policies";

/**
 * Process-wide authorization checker with every resource's policies applied.
 * Adding a resource means a new `register*Policies` call here, never a change
 * to the ones already registered.
 */
export const authorizer = new AuthorizationService();
registerAccountPolicies(authorizer);

export { ACCOUNT_CREATE, ACCOUNT_EDIT } from "./account-policies";
export type { Decision, Policy } from "./authorization-service";
