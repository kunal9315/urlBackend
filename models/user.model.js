import mongoose from "mongoose";

const userSchema = mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
    },
    myUrls: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "url",
      default: [],
    },
  },
  { timestamps: true }
);

const User = mongoose.model("user", userSchema);
export default User;
