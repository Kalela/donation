import express, { Request, Router } from "express";
import { DonorAccountCreationService } from "../../domain/ledger/service/donor-account-creation-service";
import { AccountEditService } from "../../domain/ledger/service/account-edit-service";
import { verifyToken } from "../../domain/auth/middleware/auth";
import { authorize } from "../../domain/auth/middleware/authorize";
import { ACCOUNT_CREATE, ACCOUNT_EDIT } from "../../domain/auth/authorization";
import { Account } from "../../domain/ledger/data/account";

const router: Router = express.Router()

const donorAccountCreationService = new DonorAccountCreationService()
const accountEditService = new AccountEditService()

const loadAccountByRef = (req: Request) => Account.findOneBy({ internalRef: req.params.internalRef });

router.post(
    donorAccountCreationService.url,
    verifyToken,
    authorize(ACCOUNT_CREATE),
    donorAccountCreationService.createAccount,
);
router.patch(
    accountEditService.url,
    verifyToken,
    authorize(ACCOUNT_EDIT, loadAccountByRef, "Account does not exist"),
    accountEditService.editAccount,
);

export default router
