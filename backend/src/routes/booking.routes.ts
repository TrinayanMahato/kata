import { Router } from "express";
import { authorize } from "../middleware/auth";
import { bookTickets, addSeats, getMyBookings } from "../controllers/booking.controller";

/** Mounted at /api, because booking paths start with both /events and /bookings. */
const router = Router();

router.post("/events/:id/book", authorize("user"), bookTickets);
router.post("/events/:id/add-seats", authorize("admin"), addSeats);
router.get("/bookings/me", authorize("user"), getMyBookings);

export default router;
