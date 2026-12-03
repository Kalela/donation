import express, { Router } from "express";
import DonationService from "../../domain/donation/service/create-donation-service";
import { verifyToken } from "../../domain/auth/middleware/auth";

const router: Router = express.Router()

const donationService = new DonationService()

router.post(donationService.url, verifyToken, donationService.createDonation)


export default router
