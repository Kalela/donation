import MonetaryAmount from "../../../domain/common/models/monetary-amount";
import CharityDonationShare from "./charity-donation-share";

export default class DonationRequest extends Request {
    accountInternalRef: string
    amount: MonetaryAmount
    split: CharityDonationShare[]
}