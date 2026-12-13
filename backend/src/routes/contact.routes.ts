import { Router } from "express";
import { authorize } from "../middleware/auth";
import { sendContactMessage } from "../controllers/contact.controller";

/** Mounted at /api/contact. */
const router = Router();

router.post("/", authorize("user"), sendContactMessage);

export default router;
