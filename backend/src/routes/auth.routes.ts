import { Router } from "express";
import { adminLogin, customerLogin, signup } from "../controllers/auth.controller";
import { sendVerificationCode, verifyCode } from "../controllers/verification.controller";

const router = Router();

router.post("/admin/login", adminLogin);
router.post("/customer/login", customerLogin);
router.post("/signup", signup);
router.post("/send-code", sendVerificationCode);
router.post("/verify-code", verifyCode);

export default router;
