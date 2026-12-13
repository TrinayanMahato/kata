import { Router } from "express";
import { bodyEmail, clientIp, rateLimit } from "../middleware/rateLimit";
import { adminLogin, customerLogin, register } from "../controllers/auth.controller";
import { sendVerificationCode, verifyCode } from "../controllers/verification.controller";

/**
 * Mounted at /api/auth. Customers use /register and /login (the paths the
 * brief asks for); admins log in separately at /admin/login from the admin
 * portal. There is no admin sign-up endpoint.
 *
 * Rate limits (Redis, see middleware/rateLimit.ts): register and send-code
 * below; login and admin/login count only failed attempts, so their limits
 * are in the controller (utils/loginAttempts.ts); verify-code deletes a
 * code after 5 wrong guesses. Every /api route is also limited in app.ts.
 */
const router = Router();

router.post("/register", rateLimit({ name: "register", limit: 10, windowSeconds: 3600, key: clientIp }), register);
router.post("/login", customerLogin);
router.post("/admin/login", adminLogin);
router.post(
  "/send-code",
  rateLimit({ name: "send-code-minute", limit: 1, windowSeconds: 60, key: bodyEmail }),
  rateLimit({ name: "send-code-hour", limit: 5, windowSeconds: 3600, key: bodyEmail }),
  rateLimit({ name: "send-code-ip", limit: 20, windowSeconds: 3600, key: clientIp }),
  sendVerificationCode
);
router.post("/verify-code", verifyCode);

export default router;
