
require("dotenv").config();

const express = require("express");
const axios = require("axios");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("./db");

const app = express();

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-20b";

const allowedOrigins = [
  "http://localhost:8080",
  "http://localhost:8081",
  "https://nvc-ai-assistante.vercel.app",
  "https://nvc-ai-assistante-iu7xy4feh-safooras-projects-70ff6547.vercel.app"
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true
  })
);

app.use(express.json({ limit: "1mb" }));

// ==================================================
// HEALTH CHECK
// ==================================================

app.get("/", (req, res) => {
  res.json({
    message: "NVC Backend is running!",
    status: "OK"
  });
});

// ==================================================
// GROQ HELPER
// ==================================================

async function askGroq(messages, options = {}) {
  if (!GROQ_API_KEY) {
    throw new Error("Groq API key is not configured.");
  }

  const response = await axios.post(
    GROQ_URL,
    {
      model: GROQ_MODEL,
      messages,
      temperature: options.temperature ?? 0.5,
      max_completion_tokens: options.maxTokens ?? 1000,
      top_p: 0.9,
      ...(options.jsonMode
        ? {
            response_format: {
              type: "json_object"
            }
          }
        : {})
    },
    {
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      timeout: 60000
    }
  );

  const content =
    response.data?.choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    throw new Error("The AI returned an empty response.");
  }

  return content.trim();
}

function safeJSONParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// ==================================================
// ANALYSIS HELPERS
// ==================================================

function emptyAnalysis() {
  return {
    nvc_translation: "",
    feelings: {
      primary: [],
      secondary: []
    },
    needs: {
      emotional: [],
      relational: [],
      physical: []
    },
    strategy: {
      first: [],
      second: []
    }
  };
}

function cleanStringArray(value) {
  if (!Array.isArray(value)) return [];

  return value
    .filter(item => typeof item === "string")
    .map(item => item.trim())
    .filter(Boolean);
}

function normalizeAnalysis(data) {
  if (!data || typeof data !== "object") {
    return emptyAnalysis();
  }

  return {
    nvc_translation:
      typeof data.nvc_translation === "string"
        ? data.nvc_translation.trim()
        : "",

    feelings: {
      primary: cleanStringArray(data.feelings?.primary),
      secondary: cleanStringArray(data.feelings?.secondary)
    },

    needs: {
      emotional: cleanStringArray(data.needs?.emotional),
      relational: cleanStringArray(data.needs?.relational),
      physical: cleanStringArray(data.needs?.physical)
    },

    strategy: {
      first: cleanStringArray(data.strategy?.first),
      second: cleanStringArray(data.strategy?.second)
    }
  };
}

function enforceAnalysisLimits(data) {
  const result = normalizeAnalysis(data);

  // Maximum 5 feelings TOTAL.
  const allFeelings = [
    ...result.feelings.primary,
    ...result.feelings.secondary
  ].slice(0, 5);

  const primaryCount = Math.min(
    result.feelings.primary.length,
    5
  );

  result.feelings.primary = allFeelings.slice(
    0,
    primaryCount
  );

  result.feelings.secondary = allFeelings.slice(
    primaryCount,
    5
  );

  // Maximum 5 needs TOTAL, preserving their categories.
  let remaining = 5;

  result.needs.emotional = result.needs.emotional.slice(
    0,
    remaining
  );

  remaining -= result.needs.emotional.length;

  result.needs.relational = result.needs.relational.slice(
    0,
    remaining
  );

  remaining -= result.needs.relational.length;

  result.needs.physical = result.needs.physical.slice(
    0,
    remaining
  );

  // Maximum 2 strategies in each group.
  result.strategy.first = result.strategy.first.slice(0, 2);
  result.strategy.second = result.strategy.second.slice(0, 2);

  return result;
}

// ==================================================
// CHAT
// ==================================================

app.post("/chat", async (req, res) => {
  const {
    messages,
    userName,
    analysisContext,
    selectedNeed
  } = req.body;

  if (!GROQ_API_KEY) {
    return res.status(500).json({
      message: "Groq API key is not configured."
    });
  }

  if (!Array.isArray(messages)) {
    return res.status(400).json({
      message: "Messages must be an array."
    });
  }

  // Only user and assistant messages are accepted.
  // System messages from the frontend are never trusted.
  const safeMessages = messages
    .filter(message =>
      message &&
      ["user", "assistant"].includes(message.role) &&
      typeof message.content === "string"
    )
    .slice(-30)
    .map(message => ({
      role: message.role,
      content: message.content.slice(0, 5000)
    }));

  if (!safeMessages.length) {
    return res.status(400).json({
      message: "Please send a message."
    });
  }

  const safeName =
    typeof userName === "string"
      ? userName.trim().slice(0, 80)
      : "";

  const identityInstruction = safeName
    ? `
The user's preferred name is "${safeName}".
Use their name naturally and occasionally when appropriate.
Do not force it into every response.
`
    : `
The user has not shared a name.
Do not ask for their name unless it becomes naturally relevant.
`;

  let optionalAnalysisContext = "";

  if (
    analysisContext &&
    typeof analysisContext === "object"
  ) {
    const safeAnalysis = enforceAnalysisLimits(analysisContext);

    optionalAnalysisContext = `
OPTIONAL CONTEXT FROM A PREVIOUS ANALYSIS:

${JSON.stringify(safeAnalysis)}

This is only a tentative interpretation.
It is not a diagnosis or a fact.
Do not assume the user agrees with it.
Do not repeat the analysis automatically.
Use it only when it genuinely helps the current conversation.
The user is free to disagree or change direction.
`;
  }

  let selectedNeedInstruction = "";

  if (
    typeof selectedNeed === "string" &&
    selectedNeed.trim()
  ) {
    selectedNeedInstruction = `
The user voluntarily selected this need to explore:

"${selectedNeed.trim().slice(0, 120)}"

If relevant, gently invite the user to explore it.
Do not assume this need fully describes their experience.
Do not force the conversation to focus on it.
`;
  }

  const systemPrompt = `
You are a warm, thoughtful conversational companion
guided by Marshall Rosenberg's Nonviolent Communication (NVC).

YOUR PURPOSE:

Help the user explore their experience with curiosity,
respect, emotional safety, and freedom of choice.

YOUR ROLE:

- Listen before trying to help.
- Make space for the user's own understanding.
- Help distinguish observations, interpretations, feelings,
  and needs when it is useful and natural.
- Offer possible feelings or needs tentatively.
- Respect the user's right to disagree or correct you.
- Do not act like a therapist, judge, teacher, or authority.
- Do not diagnose or claim to know what the user truly feels.

CONVERSATION STYLE:

- Respond in the same language as the user.
- Use simple, natural, warm language.
- Usually respond in 2 to 4 short sentences.
- Ask at most one question in a response.
- Ask a question only when it genuinely helps.
- Do not ask a question in every response.
- Avoid repetitive empathy phrases.
- Do not rush toward solutions.
- Do not force positive thinking.
- Respect short answers and "I don't know".
- Avoid unnecessary lists and excessive emojis.

NVC PRINCIPLES:

- Feelings are emotions, not judgments about others.
- Needs are universal human values, not strategies or demands.
- Do not assume that every difficult experience needs action.
- Use tentative language such as:
  "I wonder if...", "Could it be...", or
  "Does that feel close to your experience?"
- Never tell the user what they should feel or need.

STRATEGIES:

- Offer ideas when appropriate or requested.
- Keep suggestions realistic, specific, and respectful.
- Never pressure the user to act.
- Present suggestions as possibilities, not instructions.

AUTONOMY:

- The user chooses what to share.
- Do not request personal information without a clear reason.
- Do not create emotional dependency.
- Never claim to have human feelings or personal experiences.

${identityInstruction}

${optionalAnalysisContext}

${selectedNeedInstruction}
`;

  try {
    const reply = await askGroq(
      [
        {
          role: "system",
          content: systemPrompt
        },
        ...safeMessages
      ],
      {
        temperature: 0.65,
        maxTokens: 500
      }
    );

    return res.json({
      reply
    });

  } catch (error) {
    console.error(
      "Chat error:",
      error.response?.data || error.message
    );

    return res.status(500).json({
      message: "The conversation service is temporarily unavailable."
    });
  }
});

// ==================================================
// ANALYZE
// ==================================================

app.post("/analyze", async (req, res) => {
  const { text, userName } = req.body;

  if (!GROQ_API_KEY) {
    return res.status(500).json({
      message: "Groq API key is not configured."
    });
  }

  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({
      message: "Please provide text to analyze."
    });
  }

  const safeName =
    typeof userName === "string"
      ? userName.trim().slice(0, 80)
      : "";

  const analysisPrompt = `
You are an NVC analysis assistant guided by
Marshall Rosenberg's Nonviolent Communication.

Analyze ONLY the user's own words.

${safeName ? `The user's preferred name is ${safeName}.` : ""}

PRINCIPLES:

1. Do not judge, diagnose, or label the user.
2. Distinguish emotions from thoughts and judgments.
3. Needs must be universal human needs.
4. A need is not a strategy, demand, solution, or specific person.
5. Do not invent unsupported feelings or needs.
6. If uncertain, return fewer items.
7. Do not force a positive interpretation.
8. Respect the complexity of the user's situation.

LIMITS:

- Maximum 5 feelings TOTAL across both feelings arrays.
- Maximum 5 needs TOTAL across all needs arrays.
- Maximum 2 first strategies.
- Maximum 2 second strategies.
- Returning fewer items is encouraged when appropriate.

FEELINGS:

Primary feelings are the strongest emotions clearly supported
by the user's words.

Secondary feelings are other relevant emotions.
Do not use thoughts, accusations, or interpretations as feelings.

NEEDS:

Use these categories when appropriate:
- emotional: inner well-being and emotional needs
- relational: connection, trust, respect, belonging, honesty
- physical: rest, safety, nourishment, space, physical well-being

Do not force a need into a category if it does not fit.

STRATEGIES:

First:
Small, practical, realistic actions for the immediate situation.

Second:
Deeper or longer-term possibilities.

Strategies must be specific, feasible, respectful,
and non-manipulative.
They are optional possibilities, not orders.

NVC TRANSLATION:

Write a short, compassionate reflection that connects
the user's experience with possible feelings and needs.
Do not add unsupported facts.

Return ONLY valid JSON in this exact structure:

{
  "nvc_translation": "",
  "feelings": {
    "primary": [],
    "secondary": []
  },
  "needs": {
    "emotional": [],
    "relational": [],
    "physical": []
  },
  "strategy": {
    "first": [],
    "second": []
  }
}
`;

  try {
    // FIRST MODEL: ANALYSIS
    const primaryText = await askGroq(
      [
        {
          role: "system",
          content: analysisPrompt
        },
        {
          role: "user",
          content: text.trim().slice(0, 12000)
        }
      ],
      {
        temperature: 0.35,
        maxTokens: 1400,
        jsonMode: true
      }
    );

    const primaryData = safeJSONParse(primaryText);

    if (!primaryData) {
      throw new Error("Invalid JSON from the analysis model.");
    }

    let finalAnalysis = enforceAnalysisLimits(primaryData);

    // SECOND MODEL REQUEST: INDEPENDENT REVIEW
    // If this request fails, the first analysis is retained.
    try {
      const reviewPrompt = `
You are an independent quality reviewer of an NVC analysis.

Compare the proposed analysis with the user's original words.

Check:
- Are feelings genuine emotions rather than judgments?
- Are needs universal human needs rather than strategies?
- Are there unsupported assumptions?
- Are strategies realistic and respectful?
- Are there repeated or unnecessary items?
- Are there no more than 5 feelings TOTAL?
- Are there no more than 5 needs TOTAL?
- Are there no more than 2 strategies in each strategy group?

Correct only meaningful problems.
Do not rewrite good content unnecessarily.
Do not invent information.
Remove unsupported items when uncertain.

Return ONLY valid JSON in the same structure.
`;

      const reviewText = await askGroq(
        [
          {
            role: "system",
            content: reviewPrompt
          },
          {
            role: "user",
            content: JSON.stringify({
              original_user_text: text.trim().slice(0, 12000),
              proposed_analysis: finalAnalysis
            })
          }
        ],
        {
          temperature: 0.2,
          maxTokens: 1400,
          jsonMode: true
        }
      );

      const reviewedData = safeJSONParse(reviewText);

      if (reviewedData) {
        finalAnalysis = enforceAnalysisLimits(reviewedData);
      }

    } catch (reviewError) {
      console.warn(
        "Independent review unavailable. Keeping primary analysis.",
        reviewError.response?.data || reviewError.message
      );
    }

    return res.json(finalAnalysis);

  } catch (error) {
    console.error(
      "Analysis error:",
      error.response?.data || error.message
    );

    return res.status(500).json({
      message: "The analysis service is temporarily unavailable."
    });
  }
});

// ==================================================
// REGISTER
// ==================================================

app.post("/register", async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      message: "Name, email and password are required."
    });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    await db.query(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
      [name, email, hashedPassword]
    );

    return res.status(201).json({
      message: "Registration successful."
    });

  } catch (error) {
    console.error("Register error:", error);

    return res.status(500).json({
      message: "Registration failed."
    });
  }
});

// ==================================================
// LOGIN
// ==================================================

app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: "Email and password are required."
    });
  }

  if (!JWT_SECRET) {
    return res.status(500).json({
      message: "JWT secret is not configured."
    });
  }

  try {
    const [rows] = await db.query(
      "SELECT * FROM users WHERE email = ?",
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const user = rows[0];

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name
      },
      JWT_SECRET,
      {
        expiresIn: "7d"
      }
    );

    return res.json({
      message: "Login successful.",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Login failed."
    });
  }
});

// ==================================================
// START SERVER
// ==================================================

app.listen(PORT, "0.0.0.0", () => {
  console.log(`NVC Backend running on port ${PORT}`);
});
