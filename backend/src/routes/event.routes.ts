import { Router } from "express";
import { authorize } from "../middleware/auth";
import { createEvent, listUpcomingEvents } from "../controllers/event.controller";

const router = Router();

router.post("/", authorize("admin"), createEvent);
router.get("/", authorize("user", "admin"), listUpcomingEvents);

export default router;
