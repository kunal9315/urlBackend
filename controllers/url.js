import Url from "../models/url.js";
import User from "../models/user.model.js";
import { nanoid } from "nanoid";

function normalizeAndValidateUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    return null;
  }

  let candidate = rawUrl.trim();
  if (!candidate) {
    return null;
  }

  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (
      !parsed.hostname ||
      (!parsed.hostname.includes(".") && parsed.hostname !== "localhost")
    ) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

async function authorizeUrlAccess(url, reqUser) {
  const requesterEmail = reqUser?.email?.toLowerCase() || null;

  if (url.ownerEmail) {
    if (!requesterEmail) {
      return { ok: false, status: 401, message: "Unauthorized" };
    }
    if (url.ownerEmail !== requesterEmail) {
      return { ok: false, status: 403, message: "Forbidden" };
    }
    return { ok: true };
  }

  const owningUser = await User.findOne({ myUrls: url._id }).select("email");
  if (owningUser) {
    if (!requesterEmail) {
      return { ok: false, status: 401, message: "Unauthorized" };
    }
    if (owningUser.email !== requesterEmail) {
      return { ok: false, status: 403, message: "Forbidden" };
    }
  }

  return { ok: true };
}

export async function createShortUrl(req, res) {
  const rawUrl = req.body?.longUrls ?? req.body?.longUrl;
  const user = req.user;

  if (!rawUrl || (typeof rawUrl === "string" && !rawUrl.trim())) {
    return res.status(400).json({ success: false, message: "URL is required" });
  }

  const normalizedUrl = normalizeAndValidateUrl(rawUrl);
  if (!normalizedUrl) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid URL format" });
  }

  const code = nanoid(8);

  try {
    const url = await Url.create({
      shortUrl: code,
      longUrl: normalizedUrl,
      clicks: 0,
      isActive: true,
      ownerEmail: user?.email ? user.email.toLowerCase() : null,
    });

    if (user?.email) {
      await User.findOneAndUpdate(
        { email: user.email },
        {
          $push: { myUrls: url._id },
        }
      );
    }

    res.status(201).json({
      success: true,
      shortUrl: url.shortUrl,
      longUrl: url.longUrl,
      clicks: url.clicks,
      isActive: url.isActive,
      createdAt: url.createdAt,
    });
  } catch (err) {
    console.error("Create Short URL Error:", err.message);
    res
      .status(500)
      .json({ success: false, message: "Failed to create short URL" });
  }
}

export async function redirectToLongUrl(req, res) {
  const { code } = req.params;

  try {
    const existing = await Url.findOne({ shortUrl: code });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Short URL not found",
        error: "Short URL not found",
      });
    }

    if (existing.isActive === false) {
      return res.status(403).json({
        success: false,
        deactivated: true,
        message: "This short link has been deactivated by its owner.",
        error: "This short link has been deactivated by its owner.",
      });
    }

    const url = await Url.findOneAndUpdate(
      { _id: existing._id, isActive: { $ne: false } },
      { $inc: { clicks: 1 } },
      { new: true }
    );

    if (!url) {
      return res.status(403).json({
        success: false,
        deactivated: true,
        message: "This short link has been deactivated by its owner.",
        error: "This short link has been deactivated by its owner.",
      });
    }

    res.status(200).json({ success: true, longUrl: url.longUrl });
  } catch (err) {
    console.error("Redirect Error:", err.message);
    res.status(500).json({
      success: false,
      message: "Failed to redirect",
      error: "Failed to redirect",
    });
  }
}

export const getAll = async (req, res) => {
  const user = req.user;

  if (!user) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  try {
    const foundUser = await User.findOne({ email: user.email }).populate({
      path: "myUrls",
      select: "shortUrl longUrl clicks isActive createdAt -_id",
      options: { sort: { createdAt: -1 } },
    });

    if (!foundUser) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const normalizedUrls = foundUser.myUrls.map((url) => ({
      shortUrl: url.shortUrl,
      longUrl: url.longUrl,
      clicks: url.clicks,
      isActive: url.isActive !== false,
      createdAt: url.createdAt,
    }));

    res.status(200).json({ success: true, allUrl: normalizedUrls });
  } catch (err) {
    console.error("Get All URLs Error:", err.message);
    res
      .status(500)
      .json({ success: false, message: "Failed to fetch analytics" });
  }
};

export async function toggleUrlStatus(req, res) {
  const { code } = req.params;

  try {
    const url = await Url.findOne({ shortUrl: code });
    if (!url) {
      return res
        .status(404)
        .json({ success: false, message: "Short URL not found" });
    }

    const auth = await authorizeUrlAccess(url, req.user);
    if (!auth.ok) {
      return res
        .status(auth.status)
        .json({ success: false, message: auth.message });
    }

    url.isActive = url.isActive === false;
    await url.save();

    res.status(200).json({
      success: true,
      shortUrl: url.shortUrl,
      isActive: url.isActive,
    });
  } catch (err) {
    console.error("Toggle URL Status Error:", err.message);
    res
      .status(500)
      .json({ success: false, message: "Failed to update link status" });
  }
}

export async function deleteUrl(req, res) {
  const { code } = req.params;

  try {
    const url = await Url.findOne({ shortUrl: code });
    if (!url) {
      return res
        .status(404)
        .json({ success: false, message: "Short URL not found" });
    }

    const auth = await authorizeUrlAccess(url, req.user);
    if (!auth.ok) {
      return res
        .status(auth.status)
        .json({ success: false, message: auth.message });
    }

    await Url.deleteOne({ _id: url._id });
    await User.updateMany(
      { myUrls: url._id },
      { $pull: { myUrls: url._id } }
    );

    res.status(200).json({
      success: true,
      message: "Short URL deleted successfully",
      shortUrl: code,
    });
  } catch (err) {
    console.error("Delete URL Error:", err.message);
    res
      .status(500)
      .json({ success: false, message: "Failed to delete short URL" });
  }
}
