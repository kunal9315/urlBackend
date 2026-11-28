import express from "express";
import {
  handelSignup,
  handelLogin,
  handelLogout,
} from "../controllers/user.controller.js";

const userRoutes = express.Router();

userRoutes.post("/signup", handelSignup);
userRoutes.post("/login", handelLogin);
userRoutes.post("/logout", handelLogout);

export default userRoutes;
