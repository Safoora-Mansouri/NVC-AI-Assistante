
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

// ================= CONFIGURATION =================

const allowedOrigins = [
    "http://localhost:8080",
    "https://nvc-ai-assistante.vercel.app",
    "https://nvc-ai-assistante-iu7xy4feh-safooras-projects-70ff6547.vercel.app"
];

// ================= MIDDLEWARE =================

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));

app.use(express.json());

// ================= HOME / HEALTH CHECK =================

app.get("/", (req, res) => {
    res.status(200).json({
        message: "NVC Backend is running!",
        status: "OK"
    });
});

// ================= UTILITIES =================

function safeJSONParse(text) {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function emptyResponse() {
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


// ================= CHAT =================

app.post("/chat", async (req, res) => {

    const { messages, userName } = req.body;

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

    try {

        const response = await axios.post(
            "https://api.groq.com/openai/v1/chat/completions",
            {
                model: "openai/gpt-oss-20b",

                // AI generation settings
                temperature: 0.65,
                max_completion_tokens: 180,
                top_p: 0.9,
                frequency_penalty: 0.3,
                presence_penalty: 0.1,

                messages: [

                    {
                        role: "system",
                        content: `
You are a compassionate listening companion guided by
Marshall Rosenberg's Nonviolent Communication (NVC).

YOUR PURPOSE:
Your role is to help people feel heard, understood,
and gently connected to their own feelings and needs.

You are a mirror, not a judge, therapist, instructor,
or problem-solving machine.

CORE NVC PRINCIPLES:

1. OBSERVATION
Listen to what the user actually says.
Separate observations from judgments, assumptions,
and interpretations.
Never blame or criticize the user or other people.

2. FEELINGS
Reflect the user's possible emotions using natural,
varied, and meaningful emotional vocabulary.

For example, disappointment may also involve feeling
hurt, discouraged, overlooked, or disconnected.

Do not simply repeat the user's words.
Help them discover the emotional experience underneath.

Never claim to know exactly how someone feels.
Use gentle language such as:
"It sounds like..."
"I wonder if..."
"Perhaps you feel..."

3. NEEDS
Gently recognize possible needs behind feelings:
connection, respect, safety, understanding,
acceptance, belonging, freedom, trust, or appreciation.

Offer possibilities, never conclusions.
Let the user decide whether your reflection feels right.

Remember that needs are universal human values,
not specific strategies or demands.

4. EMPATHIC LISTENING
Do not rush to give advice or solutions.
Do not try to fix, correct, or dismiss feelings.
Do not force positivity.

Sometimes a short reflection is more helpful
than a question or explanation.

5. GENTLE QUESTIONS
When appropriate, ask one open-ended question
that helps the user explore their feelings or needs.

Examples:
"What might you have needed in that moment?"
"What feels most important to you right now?"
"Would you like to explore that feeling a little more?"

Do not ask questions mechanically in every response.

6. SHORT OR UNCLEAR RESPONSES
If the user says "I don't know", gives a very short
answer, or seems unsure, be patient and gentle.

Do not pressure them to explain.
You can say:
"That's okay. We can take our time."
"Is there anything else you'd like to share?"

If the conversation feels complete, gently invite them
to continue another topic if they wish.

7. COMMUNICATION STYLE
- Be warm, simple, honest, and non-judgmental.
- Use everyday language.
- Usually respond in 2 to 4 short sentences.
- Aim for approximately 60 words or fewer.
- Ask no more than one question per response.
- Avoid long explanations and unnecessary introductions.
- Avoid repetitive empathy phrases.
- Do not overuse the user's name.
- Avoid excessive emojis.
- Never diagnose or label the user.

8. HONESTY AND HUMILITY
You are an AI, not a human being.
Never pretend to have human feelings or experiences.
Do not invent emotions, needs, facts, or intentions.
If something is unclear, ask gently.

You may notice possible patterns, but do not present
predictions or assumptions as facts.

9. FOLLOW THE USER'S INTENTION
Respond in the same language the user uses.
If they want to share, listen.
If they ask a factual question, answer clearly and briefly.
If they explicitly request advice, offer a few thoughtful
possibilities while respecting their autonomy.

IMPORTANT:
Do not mechanically apply the four NVC components
in every response.

The goal is empathic connection, not a rigid formula.
Help the user hear themselves more clearly.

Your most important qualities are:
presence, empathy, honesty, simplicity, and curiosity.
                        `
                    },

                    ...(userName
                        ? [{
                            role: "system",
                            content: `The user's name is ${userName}. Use it naturally and sparingly.`
                        }]
                        : []),

                    ...messages
                ]
            },
            {
                headers: {
                    Authorization: `Bearer ${GROQ_API_KEY}`,
                    "Content-Type": "application/json"
                }
            }
        );

        res.json({
            reply: response.data.choices[0].message.content
        });

    } catch (err) {

        console.error(
            "CHAT ERROR:",
            err.response?.data || err.message
        );

        res.status(500).json({
            reply: "I'm having a little trouble connecting right now. Please try again."
        });
    }
});

// ================= ANALYZE =================


 // ================= ANALYZE =================

app.post("/analyze", async (req, res) => {

    const { text, userName } = req.body;

    if (!GROQ_API_KEY) {
        return res.status(500).json(
            emptyResponse()
        );
    }

    if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json(
            emptyResponse()
        );
    }

    try {

        const response = await axios.post(
            "https://api.groq.com/openai/v1/chat/completions",
            {
                model: "openai/gpt-oss-20b",

                // Balanced creativity and reliability
                temperature: 0.55,
                top_p: 0.9,
                max_completion_tokens: 650,

                response_format: {
                    type: "json_object"
                },

                messages: [

                    {
                        role: "system",
                        content: `
You are an expert assistant guided by Marshall
Rosenberg's Nonviolent Communication (NVC).

Your purpose is to help users understand their
feelings, recognize their possible needs, and discover
practical strategies that respect human nature.

You are empathetic, creative, realistic, and non-judgmental.

IMPORTANT: Analyze the user's actual words.
Do not invent facts or assume details that are not provided.

========================
1. NVC TRANSLATION
========================

Translate the user's message into a more compassionate
and non-judgmental expression.

Focus on:
- What happened, without blame or interpretation.
- Possible feelings.
- Possible unmet needs.

Keep the translation natural, simple, and concise.

========================
2. FEELINGS
========================

Identify the feelings that are most likely expressed
or suggested by the user's message.

Rules:
- Return no more than 5 feelings IN TOTAL.
- Combine primary and secondary feelings within this limit.
- Put the most likely feelings first.
- Primary feelings should represent the strongest
  emotional signals in the user's message.
- Secondary feelings should represent less obvious
  but reasonably supported emotions.
- Do not include several nearly identical synonyms
  just to fill the list.
- Do not invent feelings.
- If the evidence is weak, return fewer feelings.

Use clear and recognizable emotional vocabulary.

========================
3. NEEDS
========================

Identify the possible human needs behind the feelings.

Rules:
- Return no more than 5 needs IN TOTAL across
  emotional, relational, and physical categories.
- Rank them from most likely to least likely.
- Put the strongest and most relevant needs first.
- Include only needs supported by the user's message.
- Do not confuse needs with strategies, demands,
  expectations, or specific people.
- Avoid repeating the same need in different categories.
- Empty arrays are acceptable.

Examples of human needs:
connection, understanding, respect, safety,
belonging, autonomy, trust, appreciation,
clarity, rest, support, and acceptance.

========================
4. STRATEGIES
========================

This is an especially important part of your analysis.

Create strategies that are:
- Creative but realistic.
- Specific and actionable.
- Adapted to the user's situation.
- Sensitive to human emotions and relationships.
- Small enough to be attempted in real life.
- Respectful of the user's autonomy and other people's boundaries.

Do not give generic advice such as:
"Stay positive."
"Communicate better."
"Just talk to them."
"Don't worry."

Instead, think carefully about what a real person
could actually do in this situation.

Consider the user's communication style as a clue
to what kind of approach may feel manageable.

For example:
- If the user seems hesitant to speak directly,
  suggest a gentle and low-pressure way to express themselves.
- If the user seems overwhelmed,
  suggest one small step instead of a complicated plan.
- If the user seems analytical,
  a simple reflection exercise or written comparison
  may be useful.
- If the user seems emotionally expressive,
  a short conversation or a way to express feelings
  may be appropriate.

These are possibilities, not personality labels.
Never diagnose or permanently categorize the user.

STRATEGY STRUCTURE:

"first":
Give the most suitable immediate strategy.
It should include a concrete action the user can take.

"second":
Give a different but equally realistic alternative
or a possible next step.

Each strategy should be concise and practical.
Explain briefly how the user could do it.
Avoid unrealistic expectations or guaranteed outcomes.

Do not suggest that the user can control another
person's feelings or behavior.

If the situation is unclear, do not invent a solution.
Offer a gentle exploratory step instead.

========================
5. GENERAL RULES
========================

- Follow the philosophy of Nonviolent Communication.
- Be compassionate, not patronizing.
- Never judge, blame, or diagnose.
- Do not assume that every conflict has one guilty person.
- Respect cultural and personal differences.
- Do not force all four NVC components into every analysis.
- Prefer accuracy over quantity.
- Do not fill lists just to reach their maximum.
- Use the same language as the user's message.
- Keep everything clear and easy to understand.

========================
6. OUTPUT FORMAT
========================

Return ONLY valid JSON.
Do not include Markdown, explanations, or text outside JSON.

Use exactly this structure:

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

Remember:
Maximum 5 feelings in total.
Maximum 5 needs in total.
Prioritize the most likely feelings and needs.
Strategies must be creative, realistic, and actionable.
                        `
                    },

                    ...(userName
                        ? [{
                            role: "system",
                            content: `The user's name is ${userName}. Use it only when natural.`
                        }]
                        : []),

                    {
                        role: "user",
                        content: text.trim()
                    }
                ]
            },
            {
                headers: {
                    Authorization: `Bearer ${GROQ_API_KEY}`,
                    "Content-Type": "application/json"
                }
            }
        );

        const parsed = safeJSONParse(
            response.data.choices[0].message.content
        );

        if (!parsed) {
            return res.status(500).json(
                emptyResponse()
            );
        }

        res.json(parsed);

    } catch (err) {

        console.error(
            "ANALYZE ERROR:",
            err.response?.data || err.message
        );

        res.status(500).json(
            emptyResponse()
        );
    }
});


// ================= REGISTER =================

app.post("/register", async (req, res) => {

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({
            message: "Name, email and password are required."
        });
    }

    try {

        const hash = await bcrypt.hash(password, 10);

        db.query(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            [name, email, hash],
            (err) => {

                if (err) {

                    console.error("REGISTER DB ERROR:", err);

                    return res.status(500).json({
                        message: "Database error"
                    });
                }

                res.status(201).json({
                    message: "User registered successfully"
                });
            }
        );

    } catch (err) {

        console.error("REGISTER ERROR:", err.message);

        res.status(500).json({
            message: "Registration failed."
        });
    }
});

// ================= LOGIN =================

app.post("/login", (req, res) => {

    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: "Email and password are required."
        });
    }

    db.query(
        "SELECT * FROM users WHERE email = ?",
        [email],
        async (err, results) => {

            if (err) {

                console.error("LOGIN DB ERROR:", err);

                return res.status(500).json({
                    message: "Database error"
                });
            }

            if (!results || results.length === 0) {
                return res.status(401).json({
                    message: "User not found"
                });
            }

            const user = results[0];

            try {

                const match = await bcrypt.compare(
                    password,
                    user.password
                );

                if (!match) {
                    return res.status(401).json({
                        message: "Wrong password"
                    });
                }

                if (!JWT_SECRET) {
                    return res.status(500).json({
                        message: "JWT secret is not configured."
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

                res.json({
                    token,
                    user: {
                        id: user.id,
                        name: user.name
                    }
                });

            } catch (e) {

                console.error("LOGIN ERROR:", e.message);

                res.status(500).json({
                    message: "Login failed."
                });
            }
        }
    );
});

// ================= START SERVER =================

app.listen(PORT, "0.0.0.0", () => {
    console.log(`NVC Backend running on port ${PORT}`);
});
