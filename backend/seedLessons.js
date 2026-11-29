
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "./config/database.js";
import Lessonai from "./models/Lessonai.js";
import { lessonsData } from "./data/lessonsData.js";

async function seedLessons() {
  try {
    await connectDB();

    console.log("Connected to MongoDB");

    const operations = lessonsData.map((lesson) => ({
      updateOne: {
        filter: {
          level: lesson.level,
          dayNumber: lesson.dayNumber,
        },
        update: {
          $setOnInsert: {
            level: lesson.level,
            dayNumber: lesson.dayNumber,
            title: lesson.title,
          },
        },
        upsert: true,
      },
    }));

    const result = await Lessonai.bulkWrite(operations);

    console.log("Curriculum seeded successfully");

    console.table({
      curriculumLessons: lessonsData.length,
      inserted: result.upsertedCount,
      matched: result.matchedCount,
      modified: result.modifiedCount,
    });

    const counts = await Lessonai.aggregate([
      {
        $group: {
          _id: "$level",
          lessons: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    console.table(counts);
  } catch (error) {
    console.error("SEED ERROR:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedLessons();
