import Subscription from "../models/Subscription.js";

import {
  normalizeLevel,
  isValidLevel,
  hasLevelAccess,
} from "../config/levels.js";



export async function requireLevelAccess(req, res, next) {
  try {
    const userId = req.user?._id;

    const level = normalizeLevel(req.params.level);

  

    if (!userId) {
      return res.status(401).json({
        success: false,
        code: "UNAUTHORIZED",
        message: "Please log in to access lessons.",
      });
    }

  

    if (!isValidLevel(level)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_LEVEL",
        message: "Invalid CEFR level.",
      });
    }



    const subscription = await Subscription.findOne({
      user: userId,
    });

    const plan =
      normalizeLevel(subscription?.plan) || "FREE";

 
    if (!hasLevelAccess(plan, level)) {
      return res.status(403).json({
        success: false,
        code: "SUBSCRIPTION_REQUIRED",
        message: "Access denied. Upgrade required.",
        plan,
        requiredLevel: level,
      });
    }


    req.subscription = subscription;
    req.subscriptionPlan = plan;

    return next();
  } catch (error) {
    console.error("SUBSCRIPTION CHECK ERROR:", {
      name: error.name,
      code: error.code,
      level: req.params.level,
    });

    return res.status(500).json({
      success: false,
      code: "SUBSCRIPTION_LOOKUP_FAILED",
      message: "Subscription check failed.",
    });
  }
}
