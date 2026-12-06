import express, { Router } from "express";
import { DonorAccountCreationService } from "../../domain/ledger/service/donor-account-creation-service";
import { AccountEditService } from "../../domain/ledger/service/account-edit-service";
import { verifyToken } from "../../domain/auth/middleware/auth";
import { verifyRole } from "../../domain/auth/middleware/rbac";

const router: Router = express.Router()

const donorAccountCreationService = new DonorAccountCreationService()
const accountEditService = new AccountEditService()

// Account administration is admin-only: verifyToken establishes req.user (the
// source of the createdBy/modifiedBy audit stamp), verifyRole gates the action.
const adminOnly = [verifyToken, verifyRole(["admin"])];

router.post(donorAccountCreationService.url, adminOnly, donorAccountCreationService.createAccount);
router.patch(accountEditService.url, adminOnly, accountEditService.editAccount);

export default router
