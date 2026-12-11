import { Router } from "express";
import { authorize } from "../middleware/auth";
import { createEvent, listUpcomingEvents, searchEvents } from "../controllers/event.controller";

const router = Router();

router.post("/", authorize("admin"), createEvent);
// "/search" must stay above any "/:id" route, or Express would treat "search" as an id.
router.get("/search", authorize("user", "admin"), searchEvents);
router.get("/", authorize("user", "admin"), listUpcomingEvents);

export default router;
