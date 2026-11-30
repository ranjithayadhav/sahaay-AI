
import express from "express";
import { fileURLToPath } from "node:url";
import { understand } from "./nlp.mjs";

// Create Express server
const app = express();

// Allow JSON requests
app.use(express.json({ limit: "32kb" }));

// Serve frontend files
app.use(
    express.static(
        fileURLToPath(
            new URL("./public", import.meta.url)
        )
    )
);

// NLP API endpoint
app.post("/api/intent", (req, res) => {

    const {
        text,
        language = "en-IN"
    } = req.body || {};

    // Validate user input
    if (
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 4000
    ) {
        return res.status(400).json({
            error: "Invalid text"
        });
    }

    try {

        // Send text to our NLP engine
        const response = understand(text, language);

        // Display result in terminal
        console.log("NLP command:", response.command || "(none)");

        // Send response to frontend
        res.json(response);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            mode: "local",
            error: "NLP processing failed"
        });
    }
});

// Check backend status
app.get("/api/status", (req, res) => {

    res.json({
        status: "running",
        engine: "Rule-based NLP",
        ollama: false,
        apiKeyRequired: false
    });
});

// Start server
app.listen(8000, "127.0.0.1", () => {
    console.log("Sahaay: http://localhost:8000");
    console.log("NLP Engine: Active");
    console.log("Ollama: Not required");
});
