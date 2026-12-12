import { Router } from "express";
import { authorize } from "../middleware/auth";
import {
  createEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
} from "../controllers/event.controller";

const router = Router();

router.post("/", authorize("admin"), createEvent);
// "/search" must stay above any "/:id" route, or Express would treat "search" as an id.
// Browsing is public so visitors can see events before logging in; booking still needs a login.
router.get("/search", searchEvents);
router.get("/", listUpcomingEvents);
router.put("/:id", authorize("admin"), updateEvent);
router.delete("/:id", authorize("admin"), deleteEvent);

export default router;
