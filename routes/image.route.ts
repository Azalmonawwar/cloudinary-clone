import express from "express";
import uploadImage from "../controllers/image.controller.ts";
const router = express.Router();

router.get("/upload", uploadImage);
