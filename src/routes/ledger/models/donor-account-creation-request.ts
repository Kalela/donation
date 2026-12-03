export interface DonorAccountCreationRequest extends Request {
    user_internal_ref : string
    account_number : string
    account_holder_name : string
    account_alias : string
    currency : string

}
