import { Decimal } from "decimal.js";
import { DineroCurrency } from "dinero.js";

export default class MonetaryAmount {
    amount: Decimal
    currency: DineroCurrency<number>
}