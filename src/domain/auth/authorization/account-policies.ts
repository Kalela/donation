import { AuthorizationService } from "./authorization-service";

export const ACCOUNT_CREATE = "account:create";
export const ACCOUNT_EDIT = "account:edit";

/** The ownership-bearing slice of an Account the edit policy needs. */
type OwnedResource = { userInternalRef: string | null };

/**
 * Registers the donor-account authorization rules:
 *   - create: the caller must hold the `donor` role.
 *   - edit: the caller must be the donor that owns the account.
 */
export function registerAccountPolicies(service: AuthorizationService): void {
    service.register(ACCOUNT_CREATE, (subject) => subject.roles.includes("donor"));

    service.register(ACCOUNT_EDIT, (subject, resource) => {
        const owner = (resource as OwnedResource | undefined)?.userInternalRef;
        return owner !== null && owner !== undefined && owner === subject.internalRef;
    });
}
