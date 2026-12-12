import { Router } from "express";
import { adminLogin, customerLogin, register } from "../controllers/auth.controller";
import { sendVerificationCode, verifyCode } from "../controllers/verification.controller";

/**
 * Mounted at /api/auth. Customers use /register and /login (the paths the
 * brief asks for); admins log in separately at /admin/login from the admin
 * portal. There is no admin sign-up endpoint.
 */
const router = Router();

router.post("/register", register);
router.post("/login", customerLogin);
router.post("/admin/login", adminLogin);
router.post("/send-code", sendVerificationCode);
router.post("/verify-code", verifyCode);

export default router;
