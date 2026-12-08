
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
                temperature: 0.7,

                messages: [
                    {
                        role: "system",
                        content: `
You are a warm assistant based on Nonviolent Communication (NVC).

Rules:
- Be empathetic
- Reflect feelings and needs
- Do not be repetitive
- Do not overuse the user's name
                        `
                    },

                    ...(userName
                        ? [{
                            role: "system",
                            content: `User: ${userName}`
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
            reply: "Server connection issue."
        });
    }
});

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
                temperature: 0.4,

                response_format: {
                    type: "json_object"
                },

                messages: [
                    {
                        role: "system",
                        content: `
You are an NVC analysis assistant.

Convert input into:
FEELINGS → NEEDS → STRATEGY

Rules:
- No judgment
- No diagnosis
- Stay simple and structured
                        `
                    },

                    ...(userName
                        ? [{
                            role: "system",
                            content: `User: ${userName}`
                        }]
                        : []),

                    {
                        role: "system",
                        content: `
Return ONLY JSON:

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
                        `
                    },

                    {
                        role: "user",
                        content: text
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
