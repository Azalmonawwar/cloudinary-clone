// controllers/images.ts
import { Request, Response } from "express";
import User from "../db/models/user.model";
import { generatePresignedUrl, deleteFromS3 } from "../utils/s3";

// ── 1. Get presigned URL ──────────────────────────────────────────────────────
export const getPresignedUrl = async (req: Request, res: Response) => {
  try {
    const { filename, mimeType, sizeBytes } = req.body;

    if (!filename || !mimeType || !sizeBytes) {
      return res.status(400).json({
        success: false,
        error: "filename, mimeType, and sizeBytes are required.",
      });
    }

    const userId = req.user._id.toString();
    const result = await generatePresignedUrl(userId, mimeType, sizeBytes);

    return res.json({ success: true, ...result });
  } catch (err: any) {
    console.error("[images/presign]", err);
    const isValidation =
      err.message.includes("Unsupported") || err.message.includes("large");
    res
      .status(isValidation ? 400 : 500)
      .json({ success: false, error: err.message });
  }
};

// ── 2. Sync metadata after upload ─────────────────────────────────────────────
export const syncImage = async (req: Request, res: Response) => {
  try {
    const {
      s3Key,
      cdnUrl,
      originalFilename,
      mimeType,
      sizeBytes,
      dimensions,
      metadata = {},
    } = req.body;

    if (
      !s3Key ||
      !cdnUrl ||
      !originalFilename ||
      !mimeType ||
      !sizeBytes ||
      !dimensions?.width ||
      !dimensions?.height
    ) {
      return res
        .status(400)
        .json({ success: false, error: "Missing required fields." });
    }

    // Security — ensure s3Key belongs to this user
    const userId = req.user._id.toString();
    if (!s3Key.startsWith(`uploads/${userId}/`)) {
      return res.status(403).json({ success: false, error: "Invalid S3 key." });
    }

    // Prevent duplicate sync
    const user = await User.findById(userId).select("images").lean();
    const duplicate = user?.images.some((img: any) => img.s3Key === s3Key);
    if (duplicate) {
      return res
        .status(409)
        .json({ success: false, error: "Image already synced." });
    }

    // Atomic push to images array
    const updated = await User.findByIdAndUpdate(
      userId,
      {
        $push: {
          images: {
            s3Key,
            cdnUrl,
            originalFilename,
            mimeType,
            sizeBytes,
            dimensions,
            metadata: {
              altText: metadata.altText || "",
              tags: metadata.tags || [],
            },
          },
        },
        $inc: { totalStorageBytes: sizeBytes },
      },
      { new: true, select: "images" },
    );

    const savedImage = updated!.images[updated!.images.length - 1];
    return res.status(201).json({ success: true, image: savedImage });
  } catch (err) {
    console.error("[images/sync]", err);
    res
      .status(500)
      .json({ success: false, error: "Failed to save image metadata." });
  }
};

// ── 3. Get all images ─────────────────────────────────────────────────────────
export const getImages = async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const tag = req.query.tag as string;

    const user = await User.findById(req.user._id).select("images").lean();
    let images = user?.images || [];

    if (tag)
      images = images.filter((img: any) => img.metadata.tags.includes(tag));

    // Sort newest first
    images.sort((a: any, b: any) => b.createdAt - a.createdAt);

    const total = images.length;
    const paginated = images.slice((page - 1) * limit, page * limit);

    return res.json({
      success: true,
      images: paginated,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error("[images/list]", err);
    res
      .status(500)
      .json({ success: false, error: "Failed to retrieve images." });
  }
};

// ── 4. Delete image ───────────────────────────────────────────────────────────
export const deleteImage = async (req: Request, res: Response) => {
  try {
    const userId = req.user._id.toString();
    const { imageId } = req.params;

    const user = await User.findById(userId).select("images").lean();
    const image = user?.images.find(
      (img: any) => img._id.toString() === imageId,
    );

    if (!image) {
      return res
        .status(404)
        .json({ success: false, error: "Image not found." });
    }

    // Run in parallel
    await Promise.all([
      deleteFromS3(image.s3Key),
      User.findByIdAndUpdate(userId, {
        $pull: { images: { _id: imageId } },
        $inc: { totalStorageBytes: -image.sizeBytes },
      }),
    ]);

    return res.json({ success: true, message: "Image deleted." });
  } catch (err) {
    console.error("[images/delete]", err);
    res.status(500).json({ success: false, error: "Failed to delete image." });
  }
};
