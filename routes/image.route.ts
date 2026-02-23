// routes/images.ts
import { Router } from "express";
import {
  getPresignedUrl,
  syncImage,
  getImages,
  deleteImage,
} from "../controllers/image.controller.ts";
import { requireAuth } from "../middleware/user.middleware";

const router = Router();

router.use(requireAuth); // all image routes require auth

router.post("/presign", getPresignedUrl);
router.post("/sync", syncImage);
router.get("/", getImages);
router.delete("/:imageId", deleteImage);

export default router;
