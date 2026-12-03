export interface AccountEditRequest extends Request {
    account_holder_name? : string
    account_alias? : string
    currency? : string
    status? : string

}
