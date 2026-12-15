import express from "express";
import authVerifyMiddleware from "../middlewares/authVerify.middleware.js";
import {
  createShortUrl,
  deleteUrl,
  getAll,
  redirectToLongUrl,
  toggleUrlStatus,
} from "../controllers/url.js";

const router = express.Router();

router.post("/short", authVerifyMiddleware, createShortUrl);

router.get("/getAll", authVerifyMiddleware, getAll);

router.patch("/:code/toggle", authVerifyMiddleware, toggleUrlStatus);

router.delete("/:code", authVerifyMiddleware, deleteUrl);

router.get("/:code", redirectToLongUrl);

export default router;
