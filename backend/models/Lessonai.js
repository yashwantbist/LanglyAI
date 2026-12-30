import mongoose from "mongoose";
import { LEVELS } from "../config/levels.js";

const BilingualText = {
  fr: {
    type: String,
    required: true,
  },

  en: {
    type: String,
    required: true,
  },
};


const aiContentSchema = new mongoose.Schema(
  {
    objective: BilingualText,

    grammarFocus: [
      {
        fr: {
          type: String,
          required: true,
        },

        en: {
          type: String,
          required: true,
        },
      },
    ],

    vocabTheme: [
      {
        fr: {
          type: String,
          required: true,
        },

        en: {
          type: String,
          required: true,
        },
      },
    ],

    explanation: {
      short: BilingualText,
      detailed: BilingualText,
    },

    keyPoints: [
      {
        point: BilingualText,

        exampleFr: {
          type: String,
          required: true,
        },

        exampleEn: {
          type: String,
          required: true,
        },
      },
    ],

    examples: [
      {
        fr: {
          type: String,
          required: true,
        },

        en: {
          type: String,
          required: true,
        },

        notes: BilingualText,
      },
    ],

    exercises: [
      {
        type: {
          type: String,
          enum: [
            "fill_blank",
            "translate",
            "short_answer",
          ],
          required: true,
        },

        prompt: BilingualText,
        answer: BilingualText,
      },
    ],

    miniQuiz: [
      {
        question: BilingualText,

        choices: [
          {
            fr: {
              type: String,
              required: true,
            },

            en: {
              type: String,
              required: true,
            },
          },
        ],

        correctIndex: {
          type: Number,
          required: true,
          min: 0,
          max: 3,
        },

        explanation: BilingualText,
      },
    ],

    tips: BilingualText,

    renderMarkdown: BilingualText,

    updatedAt: {
      type: Date,
    },

    model: {
      type: String,
    },

    promptVersion: {
      type: Number,
    },
  },

  {
    _id: false,
  }
);



const lessonSchema = new mongoose.Schema(
  {
    level: {
      type: String,
      enum: LEVELS,
      required: true,
      uppercase: true,
      trim: true,
    },

    dayNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 180,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    aiContent: {
      type: aiContentSchema,
      required: false,
      default: undefined,
    },
  },

  {
    timestamps: true,
  }
);



lessonSchema.index(
  {
    level: 1,
    dayNumber: 1,
  },
  {
    unique: true,
  }
);

const Lessonai =
  mongoose.models.Lessonai ||
  mongoose.model("Lessonai", lessonSchema);

export default Lessonai;
