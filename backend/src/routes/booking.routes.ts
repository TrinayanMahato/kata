import { Router } from "express";
import { authorize } from "../middleware/auth";
import { bookTickets } from "../controllers/booking.controller";

/** Mounted at /api, because booking paths start with both /events and /bookings. */
const router = Router();

router.post("/events/:id/book", authorize("user"), bookTickets);

export default router;
