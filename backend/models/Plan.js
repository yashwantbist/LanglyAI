import mongoose from "mongoose";
import { LEVELS } from "../config/levels.js";

const planSchema = new mongoose.Schema({
  name: {
  type: String,
  enum: LEVELS,
  required: true
},
 stripePriceId: { type: String, required: true, amount: Number, },
  
  billingInterval: { type: String, default: "month" },
}, { timestamps: true });

export default mongoose.model("Plan", planSchema);
