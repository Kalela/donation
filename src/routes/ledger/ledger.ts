import express, { Router } from "express";
import { DonorAccountCreationService } from "../../domain/ledger/service/donor-account-creation-service";
import { AccountEditService } from "../../domain/ledger/service/account-edit-service";

const router: Router = express.Router()

const donorAccountCreationService = new DonorAccountCreationService()
const accountEditService = new AccountEditService()

router.post(donorAccountCreationService.url, donorAccountCreationService.createAccount);
router.patch(accountEditService.url, accountEditService.editAccount);

export default router
