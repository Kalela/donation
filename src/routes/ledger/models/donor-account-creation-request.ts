export interface DonorAccountCreationRequest extends Request {
    userInternalRef : string
    accountNumber : string
    accountHolderName : string
    accountAlias : string
    currency : string

}
