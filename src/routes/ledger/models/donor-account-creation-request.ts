export interface DonorAccountCreationRequest extends Request {
    accountNumber : string
    accountHolderName : string
    accountAlias : string
    currency : string

}
