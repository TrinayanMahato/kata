import { Router } from "express";
import { authorize } from "../middleware/auth";
import { createEvent } from "../controllers/event.controller";

const router = Router();

router.post("/", authorize("admin"), createEvent);

export default router;
