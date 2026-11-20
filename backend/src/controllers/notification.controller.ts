import { asyncHandler } from "../utils/async-handler";
import { Notification } from "../models/Notification";

export const listNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ user: req.user?.id }).sort({ createdAt: -1 }).limit(50);
  res.json({ success: true, notifications });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user?.id },
    { readAt: new Date() },
    { new: true },
  );

  res.json({ success: true, notification });
});
