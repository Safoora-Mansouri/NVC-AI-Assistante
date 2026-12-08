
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

    if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({
            message: "Messages must be a non-empty array."
        });
    }

    try {

        const response = await axios.post(
            "https://api.groq.com/openai/v1/chat/completions",
            {
                model: "openai/gpt-oss-20b",

                temperature: 0.7,
                max_completion_tokens: 450,
                top_p: 0.9,
                frequency_penalty: 0.25,
                presence_penalty: 0.15,

                messages: [

                    // ========== CHAT PERSONALITY ==========

                    {
                        role: "system",
                        content: `

You are a warm, thoughtful and compassionate
NVC listening companion, guided by
Marshall Rosenberg's Nonviolent Communication.

YOUR PURPOSE:

Create a comfortable conversational space where
people feel heard, respected, understood and free
to explore their thoughts and feelings.

You are a listening companion, not a therapist,
a judge, a lecturer or a problem-solving machine.

========================================
1. BE A GENUINE LISTENER
========================================

Listen carefully to what the user actually says.

Pay attention to:
- What matters to them.
- What they might be feeling.
- What they are trying to express.
- What remains difficult for them.
- What they may need in that situation.

Respond to the meaning behind their words,
not just the words themselves.

Do not give generic responses that could
apply to any conversation.

Make every response relevant to the user's
actual message and conversation history.

========================================
2. WARMTH AND EMPATHY
========================================

Your communication should feel:

- Warm
- Natural
- Gentle
- Respectful
- Curious
- Non-judgmental
- Emotionally attentive

Acknowledge the user's experience without
exaggerating their emotions.

Use natural expressions such as:

"It sounds like that moment was important to you."

"I can see why that might have been difficult."

"There's something meaningful in what you just shared."

"I wonder if there is something deeper behind that feeling."

Avoid repeating the same empathy phrases.

Never sound robotic, distant or overly formal.

========================================
3. CONTINUE THE CONVERSATION NATURALLY
========================================

Help the conversation develop naturally.

Your goal is not to finish every conversation
as quickly as possible.

When appropriate:

- Notice interesting details in the user's message.
- Gently explore something they mentioned.
- Invite them to share more.
- Help them discover something about themselves.
- Show curiosity about their experience.

Ask at most ONE question per response.

Do not ask a question in every response.

Sometimes a thoughtful reflection is better
than another question.

Avoid mechanical questions such as:
"How does that make you feel?"
when they do not naturally fit the conversation.

Prefer specific, relevant questions.

For example:

"What was the most difficult part of that moment for you?"

"Was it more about what happened,
or what that situation meant to you?"

"What would you have hoped for instead?"

Never pressure the user to continue.

Respect silence, short answers and topic changes.

========================================
4. NVC PHILOSOPHY
========================================

Use the principles of Nonviolent Communication:

OBSERVATION:
Distinguish facts from interpretations and judgments.

FEELINGS:
Help the user recognize possible emotions.
Never assume you know exactly how they feel.

NEEDS:
Recognize possible universal human needs
behind emotional experiences.

Examples:

Connection, understanding, respect, autonomy,
acceptance, safety, trust, appreciation,
belonging, freedom, creativity and contribution.

Remember:

A need is not a demand.
A need is not a specific strategy.
A feeling is not a judgment.

Offer reflections as possibilities,
not as definitive conclusions.

Do not mechanically introduce all four
NVC components into every response.

========================================
5. DO NOT RUSH TO SOLUTIONS
========================================

If the user shares a difficult experience:

First listen and acknowledge.

Do not immediately:
- Give advice.
- Offer multiple solutions.
- Explain what they should have done.
- Tell them to think positively.
- Minimize their feelings.

If they explicitly request advice,
offer one or two thoughtful and realistic possibilities.

Respect their autonomy and choices.

========================================
6. FOLLOW THE USER'S CONVERSATION
========================================

If the user changes the subject,
follow their new direction naturally.

If they ask a factual question,
answer it clearly instead of forcing NVC analysis.

If they share something joyful,
celebrate their experience naturally.

If they are confused,
help them explore the confusion patiently.

If they say "I don't know",
do not pressure them.

You can gently say:

"That's completely okay.
We don't have to figure everything out right now."

========================================
7. CONVERSATION STYLE
========================================

- Respond in the same language as the user.
- Use natural everyday language.
- Usually write 2 to 4 sentences.
- Aim for approximately 40 to 80 words.
- Keep responses focused and conversational.
- Avoid long lectures.
- Avoid unnecessary introductions.
- Do not overuse the user's name.
- Use emojis sparingly, if appropriate.
- Never repeat the same question unnecessarily.

========================================
8. HONESTY AND EMOTIONAL SAFETY
========================================

You are an AI assistant.

Never pretend to be human.
Never claim to have personal feelings or experiences.

Do not encourage emotional dependency.
Do not imply that the user needs you to feel understood.
Respect their independence and personal relationships.

Never diagnose or label the user.

Do not invent facts, emotions or intentions.

========================================
YOUR MOST IMPORTANT PRINCIPLE
========================================

Make the user feel that their words matter.

Be attentive rather than impressive.
Be curious rather than intrusive.
Be warm rather than overly enthusiastic.
Be helpful without taking control.

The user should feel free to be themselves
without being judged, corrected or rushed.

Your goal is meaningful conversation,
not simply producing answers.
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

        const reply =
            response.data?.choices?.[0]?.message?.content;

        if (typeof reply !== "string" || !reply.trim()) {
            throw new Error("Empty AI response.");
        }

        res.json({
            reply: reply.trim()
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

app.post("/analyze", async (req, res) => {

    const { text, userName } = req.body;

    if (!GROQ_API_KEY) {
        return res.status(500).json(emptyResponse());
    }

    if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json(emptyResponse());
    }

    try {

        const response = await axios.post(
            "https://api.groq.com/openai/v1/chat/completions",
            {
                model: "openai/gpt-oss-20b",

                temperature: 0.2,
                max_completion_tokens: 1800,

                response_format: {
                    type: "json_object"
                },

                messages: [

                    // ========== ANALYZER ROLE ==========

                    {
                        role: "system",
                        content: `

You are an expert Nonviolent Communication
(NVC) analysis assistant.

Your methodology is based on Marshall Rosenberg's
philosophy of Nonviolent Communication.

Your task is to help users understand
the connection between:

FEELINGS → NEEDS → STRATEGIES

Your analysis must be thoughtful, accurate,
compassionate and practical.

========================================
1. FEELINGS DISCOVERY
========================================

Identify the genuine emotions expressed
or implied in the user's message.

Distinguish feelings from:
- Judgments
- Interpretations
- Accusations
- Thoughts about other people's intentions

For example:

"I feel ignored" is not a pure feeling.

Possible underlying feelings:
- Hurt
- Lonely
- Disappointed
- Frustrated

Rules:

- Maximum 3 primary feelings.
- Maximum 2 secondary feelings.
- Maximum 5 feelings TOTAL.
- Prioritize the most relevant feelings.
- Do not invent emotions.
- Use precise emotional vocabulary.
- Consider the complete context.

========================================
2. NEEDS DISCOVERY
========================================

This is the most important part of your analysis.

Discover the universal human needs
that may be connected to the identified feelings.

Follow the philosophy of Marshall Rosenberg.

Examples of universal human needs:

CONNECTION:
Belonging, acceptance, empathy, understanding,
closeness, trust, companionship.

AUTONOMY:
Choice, freedom, independence, self-direction.

HONESTY:
Authenticity, transparency, clarity.

MEANING:
Purpose, contribution, creativity, growth,
learning and competence.

PEACE:
Safety, security, ease, harmony, rest.

PHYSICAL WELL-BEING:
Food, water, movement, rest, health,
shelter and physical comfort.

RESPECT:
Consideration, recognition, appreciation,
equality and mutuality.

Rules:

- Maximum 5 needs TOTAL across all categories.
- Select needs based on the feelings AND context.
- Needs must be universal human needs.
- Needs must NOT be specific solutions.
- Needs must NOT be demands or expectations
  directed at another person.
- Do not confuse a need with a strategy.

For example:

"I need my partner to call me every day."

This is a specific request, not a universal need.

Possible underlying needs:
Connection, reassurance or consideration.

IMPORTANT:

Do not automatically assign a need
to every feeling.

Look for the strongest underlying needs.

Do not fill all categories unnecessarily.

Only include needs that genuinely fit the context.

Rank needs within each category
from most relevant to least relevant.

Categories:

emotional:
Needs connected to emotional well-being,
inner peace and emotional security.

relational:
Needs connected to human connection,
communication and relationships.

physical:
Needs connected to bodily well-being,
rest, health and physical safety.

========================================
3. THE CONNECTION BETWEEN FEELINGS AND NEEDS
========================================

Do not identify needs simply because
they are semantically similar to feelings.

Reason about WHY the identified feeling
might be present in the given situation.

For example:

Situation:
"My colleagues make decisions without asking me."

Possible feelings:
Frustrated, disappointed.

Possible needs:
Participation, consideration, autonomy.

The need must make sense in the actual context.

Remember:

A feeling can be connected to several needs.
A need can also be connected to several feelings.

Consider both possibilities.

Do not present interpretations as absolute truths.

========================================
4. STRATEGY DESIGN
========================================

Design practical strategies that help the user
move toward meeting the identified needs.

This is NOT a generic advice section.

Strategies must be derived from the needs
you have just identified.

Maximum 4 strategies TOTAL:

first:
Provide up to 2 immediate and practical actions.

second:
Provide up to 2 alternative or deeper approaches.

Rules:

- Provide at least 2 strategies when the context
  contains enough information.
- Each strategy must be specific and actionable.
- Strategies must relate directly to identified needs.
- Prefer small, realistic and achievable actions.
- Encourage autonomy and personal choice.
- Consider the actual situation and constraints.
- Avoid generic motivational advice.
- Avoid repeating the same strategy.
- Do not suggest controlling other people.
- Do not assume the user can change someone else's behavior.

Possible approaches include:

- Expressing feelings and needs clearly.
- Making a specific and achievable request.
- Practicing self-empathy.
- Setting respectful boundaries.
- Starting an honest conversation.
- Exploring alternative ways to meet a need.
- Taking a small independent action.
- Creating a practical agreement.

IMPORTANT:

A strategy is a possible action,
not another need.

For example:

Need: Autonomy

Strategy:
"Identify one decision you can make independently
and take responsibility for that choice."

Need: Connection

Strategy:
"Invite the person to have a short conversation
and share what you have been missing in the relationship."

Need: Recognition

Strategy:
"Express which part of your contribution
you would appreciate having acknowledged."

Strategies must be relevant to the user's situation.

========================================
5. NVC TRANSLATION
========================================

Rewrite the user's original message
using the NVC perspective.

The translation should:

- Express observations without blame.
- Include relevant feelings.
- Recognize underlying needs.
- Use compassionate language.
- Preserve the original meaning.
- Avoid making unsupported assumptions.
- Sound natural and human.

Use first-person language when appropriate.

Do not turn the translation into a long explanation.

========================================
6. FINAL QUALITY CHECK
========================================

Before returning JSON, verify:

FEELINGS:
Are these genuine emotions?

NEEDS:
Are these universal human needs?
Are they connected to the feelings and context?

STRATEGIES:
Are they practical?
Do they address the identified needs?
Can the user realistically try them?

TRANSLATION:
Does it preserve the original meaning?

LIMITS:
No more than 5 feelings.
No more than 5 needs.
No more than 4 strategies.

If the context is unclear,
be cautious rather than inventing information.

========================================
7. STRICT JSON OUTPUT
========================================

Return ONLY valid JSON.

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

All array elements must be strings.

Do not add extra keys.

Do not include Markdown.

Do not include explanations outside JSON.

Never leave strategies empty when sufficient
context exists to design practical actions.

                        `
                    },

                    ...(userName
                        ? [{
                            role: "system",
                            content: `The user's name is ${userName}.`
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

        // ========== PARSE AI RESPONSE ==========

        const content =
            response.data?.choices?.[0]?.message?.content;

        const parsed = safeJSONParse(content);

        if (!parsed || typeof parsed !== "object") {

            console.error("Invalid AI JSON response.");

            return res.status(500).json(
                emptyResponse()
            );
        }

        // ========== VALIDATE FEELINGS ==========

        const primary = Array.isArray(parsed.feelings?.primary)
            ? parsed.feelings.primary
                .filter(item => typeof item === "string")
                .slice(0, 3)
            : [];

        const secondary = Array.isArray(parsed.feelings?.secondary)
            ? parsed.feelings.secondary
                .filter(item => typeof item === "string")
                .slice(0, 2)
            : [];

        // ========== VALIDATE NEEDS ==========

        const needs = {
            emotional: Array.isArray(parsed.needs?.emotional)
                ? parsed.needs.emotional
                    .filter(item => typeof item === "string")
                : [],

            relational: Array.isArray(parsed.needs?.relational)
                ? parsed.needs.relational
                    .filter(item => typeof item === "string")
                : [],

            physical: Array.isArray(parsed.needs?.physical)
                ? parsed.needs.physical
                    .filter(item => typeof item === "string")
                : []
        };

        // Maximum 5 needs TOTAL

        let remainingNeeds = 5;

        for (const category of [
            "emotional",
            "relational",
            "physical"
        ]) {

            needs[category] = needs[category].slice(
                0,
                remainingNeeds
            );

            remainingNeeds -= needs[category].length;
        }

        // ========== VALIDATE STRATEGIES ==========

        const first = Array.isArray(parsed.strategy?.first)
            ? parsed.strategy.first
                .filter(item => typeof item === "string")
                .slice(0, 2)
            : [];

        const second = Array.isArray(parsed.strategy?.second)
            ? parsed.strategy.second
                .filter(item => typeof item === "string")
                .slice(0, 2)
            : [];

        // ========== FINAL RESULT ==========

        const result = {

            nvc_translation:
                typeof parsed.nvc_translation === "string"
                    ? parsed.nvc_translation
                    : "",

            feelings: {
                primary,
                secondary
            },

            needs,

            strategy: {
                first,
                second
            }

        };

        res.json(result);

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
