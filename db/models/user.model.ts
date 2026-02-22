// models/User.ts
import mongoose from "mongoose";

const ImageSchema = new mongoose.Schema(
  {
    s3Key: { type: String, required: true },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    dimensions: {
      width: { type: Number, required: true },
      height: { type: Number, required: true },
    },
    metadata: {
      altText: { type: String, default: "" },
      tags: [{ type: String }],
      exif: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    cdnUrl: { type: String, required: true },
  },
  { timestamps: true },
);

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, select: false },
    displayName: { type: String },
    avatar: { type: String },
    googleId: { type: String, unique: true, sparse: true },
    images: { type: [ImageSchema], default: [] },
    isActive: { type: Boolean, default: true },
    totalStorageBytes: { type: Number, default: 0 },
    // ✅ Track invalidated tokens (for logout)
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const User = mongoose.model("User", UserSchema);
export default User;
