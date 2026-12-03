import express, { Router } from "express";
import { RegistrationService } from "../../domain/auth/service/registration-service";
import { LoginService } from "../../domain/auth/service/login-service";

const router: Router = express.Router()

const registrationService = new RegistrationService()
const loginService = new LoginService()

router.post(registrationService.url, registrationService.registerDonor);
router.post(loginService.url, loginService.loginDonor);

export default router
