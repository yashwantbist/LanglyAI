import mongoose from "mongoose";

import { LEVELS } from "../config/levels.js";

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      enum: LEVELS,
      required: true,
      uppercase: true,
      trim: true,
    },

    stripePriceId: {
      type: String,
      required: true,
      trim: true,
    },

    amount: {
      type: Number,
      min: 0,
    },

    billingInterval: {
      type: String,
      default: "month",
    },
  },

  {
    timestamps: true,
  }
);


const Plan =
  mongoose.models.Plan ||
  mongoose.model("Plan", planSchema);

export default Plan;
