import express from "express";
import dotenv from "dotenv";

dotenv.config();

import OpenAI from "openai";
import Ajv from "ajv";

import Lessonai from "../models/Lessonai.js";
import LessonProgress from "../models/LessonProgress.js";

import { lessonsData } from "../data/lessonsData.js";

import {
  blueprints,
  levelBlueprints,
} from "../data/blueprint.js";

import {
  LEVELS,
  normalizeLevel,
  isValidLevel,
  isValidLessonDay,
} from "../config/levels.js";

import authenticate from "../middleware/authenticate.js";

import {
  requireLevelAccess,
} from "../middleware/requireSubscription.js";

import {
  lessonJsonSchema,
} from "../data/lessonJsonSchema.js";



const router = express.Router();

const MODEL = "gpt-4o-mini";

// Keep version 2 to preserve previously generated lessons.
const PROMPT_VERSION = 2;

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 150000,
      maxRetries: 0,
    })
  : null;



const ajv = new Ajv({
  allErrors: true,
});

const validateAI = ajv.compile(
  lessonJsonSchema.schema
);


const pendingGenerations = new Map();



class LessonError extends Error {
  constructor(status, code, message) {
    super(message);

    this.name = "LessonError";
    this.status = status;
    this.code = code;
  }
}



function needsGeneration(lesson) {
  const content = lesson?.aiContent;

  return (
    !content ||
    !content.renderMarkdown?.fr ||
    !content.renderMarkdown?.en ||
    !content.objective?.fr ||
    !content.objective?.en ||
    !content.explanation?.short?.fr ||
    !content.explanation?.short?.en ||
    !content.explanation?.detailed?.fr ||
    !content.explanation?.detailed?.en ||
    !content.examples?.length ||
    !content.exercises?.length ||
    !content.miniQuiz?.length ||
    content.promptVersion !== PROMPT_VERSION
  );
}



function getLessonBlueprint(level, title) {
  const levelBlueprint = levelBlueprints[level] || {};

  const lessonBlueprint = blueprints[title] || {};

  return {
    grammarFocus: [
      ...new Set([
        ...(levelBlueprint.grammarFocus || []),
        ...(lessonBlueprint.grammarFocus || []),
      ]),
    ],

    vocabTheme: [
      ...new Set([
        ...(levelBlueprint.vocabTheme || []),
        ...(lessonBlueprint.vocabTheme || []),
      ]),
    ],

    constraints: [
      ...new Set([
        ...(levelBlueprint.constraints || []),
        ...(lessonBlueprint.constraints || []),
      ]),
    ],
  };
}


async function generateLessonContent(lesson) {
  if (!openai) {
    throw new LessonError(
      503,
      "OPENAI_NOT_CONFIGURED",
      "Lesson generation service is unavailable."
    );
  }

  const level = lesson.level;
  const day = lesson.dayNumber;
  const title = lesson.title;

  const blueprint = getLessonBlueprint(
    level,
    title
  );

  const system = `
You are an expert French language educator,
professional curriculum designer and CEFR specialist.

Generate a complete structured bilingual French lesson
for CEFR level ${level}.

Return exactly the requested JSON schema.

General requirements:

- Match the vocabulary and grammar to CEFR ${level}.
- Focus primarily on the lesson title.
- Use grammatically correct French.
- Provide equivalent English explanations.
- Include practical real-world examples.
- Avoid repetitive explanations.
- Ensure every exercise has a correct answer.
- Ensure every quiz question has one correct answer.
- Use the supplied curriculum blueprint.
- Treat broad level topics as guidance.
- Prioritize lesson-specific requirements.

CEFR requirements:

A1:
Use simple present-tense sentences.
Introduce foundational vocabulary.
Explain grammar in beginner-friendly language.

A2:
Use familiar everyday situations.
Introduce connected sentences and common tenses.
Provide practical conversations.

B1:
Introduce independent communication.
Use connected paragraphs and personal experiences.
Develop intermediate grammatical structures.

B2:
Develop structured arguments.
Use complex grammatical structures.
Explain formal and informal communication.

C1:
Use advanced vocabulary and complex syntax.
Include professional and academic communication.
Explain nuanced meanings and linguistic register.
Develop critical thinking and argumentation.

C2:
Use sophisticated and idiomatic French.
Develop stylistic precision.
Include implicit meaning and cultural references.
Explain rhetorical effects and linguistic nuance.
Include advanced reformulation exercises.

Do not claim that completing a lesson guarantees
official CEFR certification.

Return valid JSON only.
`;

  const user = `
Create a complete bilingual French lesson.

CEFR Level: ${level}
Curriculum Day: ${day}
Lesson Title: ${title}

Curriculum Blueprint:

${JSON.stringify(blueprint, null, 2)}

CONTENT REQUIREMENTS:

1. Objective
- Provide a clear learning objective.
- Include French and English.

2. Grammar Focus
- Provide 2 to 5 relevant grammar topics.
- Include French and English.

3. Vocabulary Theme
- Provide 4 to 10 relevant vocabulary themes.
- Include French and English.

4. Explanation
- Short explanation: 3 to 5 lines.
- Detailed explanation: 10 to 14 lines.
- Explain concepts step by step.
- Include French and English.

5. Key Points
- Include 4 to 6 key points.
- Include a French example.
- Include an equivalent English example.

6. Examples
- Include 6 to 8 practical examples.
- Include bilingual explanatory notes.
- Avoid empty notes.

7. Exercises
- Include 6 to 8 exercises.
- Include answers for every exercise.
- Use only these exercise types:
  fill_blank
  translate
  short_answer

8. Mini Quiz
- Include 3 to 5 questions.
- Each question must have exactly 4 choices.
- correctIndex must be an integer from 0 to 3.
- Include a bilingual explanation.
- Make only one answer correct.

9. Tips
- Include one actionable learning tip.
- Include French and English.

10. Markdown Content
- Produce renderMarkdown.fr in French.
- Produce renderMarkdown.en in English.
- Each should contain at least 500 words.
- Include the following sections:
  Objective
  Explanation
  Key Points
  Examples
  Exercises with answers
  Mini Quiz with answers

LANGUAGE REQUIREMENTS:

- Every bilingual field must contain both fr and en.
- Do not leave required strings empty.
- French must be appropriate for CEFR ${level}.
- English must sound natural.
- Keep meanings equivalent in both languages.
- Ensure all explanations are relevant to "${title}".
- Avoid unnecessary repetition.
`;

  let response;

  try {
    response = await openai.chat.completions.create({
      model: MODEL,

      messages: [
        {
          role: "system",
          content: system.trim(),
        },

        {
          role: "user",
          content: user.trim(),
        },
      ],

      response_format: {
        type: "json_schema",
        json_schema: lessonJsonSchema,
      },

      temperature: 0.25,

      max_tokens: 12000,
    });
  } catch (error) {
    console.error("OPENAI REQUEST ERROR:", {
      level,
      day,
      name: error.name,
      status: error.status,
      code: error.code,
      parameter: error.param,
      requestId: error.request_id,
    });

    if (error.status === 429) {
      throw new LessonError(
        503,
        "OPENAI_RATE_LIMIT",
        "Lesson generation is temporarily unavailable."
      );
    }

    if (
      error.name === "APIConnectionTimeoutError" ||
      error.status === 408
    ) {
      throw new LessonError(
        504,
        "OPENAI_TIMEOUT",
        "Lesson generation took too long."
      );
    }

    throw new LessonError(
      502,
      "OPENAI_REQUEST_FAILED",
      "Unable to generate lesson content."
    );
  }


  const choice = response.choices?.[0];

  if (!choice) {
    throw new LessonError(
      502,
      "EMPTY_AI_RESPONSE",
      "The lesson generation service returned no result."
    );
  }

  if (choice.finish_reason === "length") {
    console.error("AI OUTPUT LIMIT REACHED:", {
      level,
      day,
      completionTokens:
        response.usage?.completion_tokens,
    });

    throw new LessonError(
      502,
      "OUTPUT_LIMIT",
      "Generated lesson exceeded the output limit."
    );
  }

  if (choice.message?.refusal) {
    throw new LessonError(
      502,
      "AI_REFUSAL",
      "The lesson could not be generated."
    );
  }

  if (choice.finish_reason !== "stop") {
    throw new LessonError(
      502,
      "INCOMPLETE_AI_RESPONSE",
      "The generated lesson was incomplete."
    );
  }

  const raw = choice.message?.content;

  if (!raw || !raw.trim()) {
    throw new LessonError(
      502,
      "EMPTY_AI_CONTENT",
      "Generated lesson content was empty."
    );
  }

 
  let aiContent;

  try {
    aiContent = JSON.parse(raw);
  } catch (error) {
    console.error("AI JSON PARSE ERROR:", {
      level,
      day,
      name: error.name,
    });

    throw new LessonError(
      502,
      "INVALID_AI_JSON",
      "Generated lesson contained invalid JSON."
    );
  }

 

  const valid = validateAI(aiContent);

  if (!valid) {
    console.error("AI SCHEMA VALIDATION ERROR:", {
      level,
      day,
      errors: validateAI.errors,
    });

    throw new LessonError(
      502,
      "INVALID_AI_SCHEMA",
      "Generated lesson failed schema validation."
    );
  }



  return {
    ...aiContent,
    updatedAt: new Date(),
    model: MODEL,
    promptVersion: PROMPT_VERSION,
  };
}


async function getOrCreateLesson(level, day) {
  const meta = lessonsData.find(
    (lesson) =>
      lesson.level === level &&
      lesson.dayNumber === day
  );

  if (!meta) {
    throw new LessonError(
      404,
      "LESSON_NOT_FOUND",
      "Lesson not found in curriculum."
    );
  }

  let lesson = await Lessonai.findOne({
    level,
    dayNumber: day,
  });

  if (!lesson) {
    console.log("Creating lesson:", {
      level,
      day,
      title: meta.title,
    });

    try {
      lesson = await Lessonai.findOneAndUpdate(
        {
          level,
          dayNumber: day,
        },

        {
          $setOnInsert: {
            level,
            dayNumber: day,
            title: meta.title,
          },
        },

        {
          upsert: true,
          new: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (error) {
      // Another server may have created the lesson.
      if (error.code === 11000) {
        lesson = await Lessonai.findOne({
          level,
          dayNumber: day,
        });

        if (!lesson) {
          throw error;
        }
      } else {
        throw error;
      }
    }
  }

  return lesson;
}



async function generateAndSaveLesson(level, day) {
  const lesson = await getOrCreateLesson(
    level,
    day
  );



  if (!needsGeneration(lesson)) {
    return lesson;
  }

  console.log("Generating AI lesson:", {
    level,
    day,
    title: lesson.title,
  });

  const aiContent =
    await generateLessonContent(lesson);

  lesson.aiContent = aiContent;

  try {
    await lesson.save();
  } catch (error) {
    console.error("LESSON SAVE ERROR:", {
      level,
      day,
      name: error.name,
      code: error.code,
      validationFields: Object.keys(
        error.errors || {}
      ),
    });

    if (error.name === "ValidationError") {
      throw new LessonError(
        500,
        "LESSON_VALIDATION_FAILED",
        "Generated lesson could not be validated."
      );
    }

    throw new LessonError(
      500,
      "LESSON_SAVE_FAILED",
      "Unable to save the generated lesson."
    );
  }

  console.log("Lesson saved successfully:", {
    level,
    day,
  });

  return lesson;
}


router.get(
  "/progress/:userId",
  authenticate,

  async (req, res) => {
    try {
      const authenticatedUserId = req.user?._id;

      if (!authenticatedUserId) {
        return res.status(401).json({
          message: "Please log in.",
        });
      }

      if (
        String(authenticatedUserId) !==
        String(req.params.userId)
      ) {
        return res.status(403).json({
          message: "Access denied.",
        });
      }

      const filter = {
        user: authenticatedUserId,
        completed: true,
      };

      if (req.query.level) {
        const level = normalizeLevel(
          req.query.level
        );

        if (!isValidLevel(level)) {
          return res.status(400).json({
            message: "Invalid level.",
          });
        }

        filter.level = level;
      }

      const progress = await LessonProgress
        .find(filter)
        .sort({ dayNumber: 1 })
        .lean();

      return res.json(progress);
    } catch (error) {
      console.error("GET PROGRESS ERROR:", {
        name: error.name,
        code: error.code,
      });

      return res.status(500).json({
        code: "PROGRESS_FETCH_FAILED",
        message: "Unable to retrieve progress.",
      });
    }
  }
);


router.get("/meta/levels", (req, res) => {
  return res.json(LEVELS);
});



router.post(
  "/progress",
  authenticate,

  (req, res, next) => {
    req.params.level = normalizeLevel(
      req.body?.level
    );

    return requireLevelAccess(req, res, next);
  },

  async (req, res) => {
    try {
      const userId = req.user?._id;

      if (!userId) {
        return res.status(401).json({
          message: "Please log in.",
        });
      }

      const {
        score,
        accuracy,
        timeSpent,
      } = req.body;

      const level = normalizeLevel(
        req.body.level
      );

      const dayNumber = Number(
        req.body.dayNumber
      );

      if (!isValidLessonDay(level, dayNumber)) {
        return res.status(400).json({
          code: "INVALID_LESSON",
          message: "Invalid lesson level or day.",
        });
      }

      const update = {
        completed: true,
        completedAt: new Date(),
      };

      if (score !== undefined) {
        const numericScore = Number(score);

        if (
          !Number.isFinite(numericScore) ||
          numericScore < 0 ||
          numericScore > 100
        ) {
          return res.status(400).json({
            message: "Invalid score.",
          });
        }

        update.score = numericScore;
      }

      if (accuracy !== undefined) {
        const numericAccuracy = Number(accuracy);

        if (
          !Number.isFinite(numericAccuracy) ||
          numericAccuracy < 0 ||
          numericAccuracy > 100
        ) {
          return res.status(400).json({
            message: "Invalid accuracy.",
          });
        }

        update.accuracy = numericAccuracy;
      }

      if (timeSpent !== undefined) {
        const numericTime = Number(timeSpent);

        if (
          !Number.isFinite(numericTime) ||
          numericTime < 0
        ) {
          return res.status(400).json({
            message: "Invalid time spent.",
          });
        }

        update.timeSpent = numericTime;
      }

      const progress =
        await LessonProgress.findOneAndUpdate(
          {
            user: userId,
            level,
            dayNumber,
          },

          {
            $set: update,
          },

          {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          }
        );

      return res.json(progress);
    } catch (error) {
      console.error("SAVE PROGRESS ERROR:", {
        name: error.name,
        code: error.code,
        validationFields: Object.keys(
          error.errors || {}
        ),
      });

      return res.status(500).json({
        code: "PROGRESS_SAVE_FAILED",
        message: "Unable to save lesson progress.",
      });
    }
  }
);

router.get(
  "/:level/:dayNumber",
  authenticate,
  requireLevelAccess,

  async (req, res) => {
    const level = normalizeLevel(
      req.params.level
    );

    const day = Number(
      req.params.dayNumber
    );

    try {
   

      if (!isValidLevel(level)) {
        return res.status(400).json({
          success: false,
          code: "INVALID_LEVEL",
          message: "Invalid CEFR level.",
        });
      }

      if (!isValidLessonDay(level, day)) {
        return res.status(400).json({
          success: false,
          code: "INVALID_LESSON_DAY",
          message:
            "Invalid day number for this level.",
        });
      }


      const generationKey = level + "-" + day;

      let generation =
        pendingGenerations.get(generationKey);

      if (!generation) {
        generation = generateAndSaveLesson(
          level,
          day
        ).finally(() => {
          pendingGenerations.delete(
            generationKey
          );
        });

        pendingGenerations.set(
          generationKey,
          generation
        );
      }

      const lesson = await generation;

      return res.status(200).json(lesson);
    } catch (error) {
      console.error("LESSON REQUEST ERROR:", {
        level,
        day,
        name: error.name,
        code: error.code,
        status: error.status,
        validationFields: Object.keys(
          error.errors || {}
        ),
      });

    

      if (error instanceof LessonError) {
        return res.status(error.status).json({
          success: false,
          code: error.code,
          message: error.message,
        });
      }


      if (error.name === "ValidationError") {
        return res.status(500).json({
          success: false,
          code: "DATABASE_VALIDATION_FAILED",
          message:
            "Lesson database validation failed.",
        });
      }

  

      return res.status(500).json({
        success: false,
        code: "LESSON_REQUEST_FAILED",
        message:
          "Unable to fetch or generate lesson.",
      });
    }
  }
);



router.get("/:level", async (req, res) => {
  try {
    const level = normalizeLevel(
      req.params.level
    );

    if (!isValidLevel(level)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_LEVEL",
        message: "Invalid CEFR level.",
      });
    }

  

    const curriculumLessons = lessonsData
      .filter((lesson) => lesson.level === level)
      .sort(
        (a, b) =>
          a.dayNumber - b.dayNumber
      );

   
    const storedLessons = await Lessonai
      .find({ level })
      .select("_id dayNumber")
      .lean();

    const storedIds = new Map(
      storedLessons.map((lesson) => [
        lesson.dayNumber,
        lesson._id,
      ])
    );

  
    const lessons = curriculumLessons.map(
      (lesson) => ({
        _id: storedIds.get(lesson.dayNumber),
        level: lesson.level,
        dayNumber: lesson.dayNumber,
        title: lesson.title,
      })
    );

    return res.status(200).json(lessons);
  } catch (error) {
    console.error("FETCH LESSON LIST ERROR:", {
      name: error.name,
      code: error.code,
      level: req.params.level,
    });

    return res.status(500).json({
      success: false,
      code: "LESSON_LIST_FAILED",
      message: "Unable to fetch lessons.",
    });
  }
});

// Export router


export default router;
