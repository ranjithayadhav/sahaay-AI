
export function understand(text, language = "en-IN") {

    const original = text.trim();

    // 1. Text preprocessing
    let input = original.toLowerCase()
        .replace(/[?!.,]+$/g, "")
        .replace(/^(could you|can you|would you|please|kindly)\s+/g, "")
        .replace(/^please\s+/, "")
        .trim();

    // 2. Multilingual command recognition
    const translations = [
        [/ಅಕ್ಷರ.*ದೊಡ್ಡ|फॉन्ट.*बड़ा|अक्षर.*बड़े/u, "increase font"],
        [/ಅಕ್ಷರ.*ಚಿಕ್ಕ|फॉन्ट.*छोटा/u, "decrease font"],
        [/ಯೂಟ್ಯೂಬ್.*ತೆರೆ|यूट्यूब.*खोल/u, "open youtube"],
        [/ನಮಸ್ಕಾರ|नमस्ते/u, "hello"]
    ];

    for (const [pattern, command] of translations) {
        if (pattern.test(input)) {
            input = command;
            break;
        }
    }

    // Standard response format
    function result(command, reply = "") {
        return {
            mode: "ai",
            engine: "rule-based-nlp",
            command,
            reply
        };
    }

    // 3. Increase font size
    if (
        /increase.*(font|text|size)/.test(input) ||
        /make.*(letters|text|font).*larger/.test(input) ||
        /make.*(letters|text|font).*bigger/.test(input) ||
        /too small|difficult to read|cannot read the letters/.test(input)
    ) {
        return result("increase font");
    }

    // 4. Decrease font size
    if (
        /decrease.*(font|text|size)/.test(input) ||
        /reduce.*(font|text|size)/.test(input) ||
        /too large|too big|smaller/.test(input)
    ) {
        return result("decrease font");
    }

    // 5. Contrast settings
    if (/high contrast|better contrast|increase contrast/.test(input)) {
        return result("high contrast");
    }

    if (/normal contrast|disable contrast|remove contrast/.test(input)) {
        return result("normal contrast");
    }

    // 6. Phone calls
    let match = input.match(
        /^(?:call|ring|dial|phone|make a call to|connect me to)\s+(.+)$/i
    );

    if (match) {
        const name = match[1].replace(/^my\s+/, "").trim();
        return result("call " + name);
    }

    // 7. WhatsApp and SMS
    match = original.match(
        /(?:tell|inform)\s+(?:my\s+)?(.+?)\s+(?:that\s+)?(?:saying\s+)?(.+)/i
    );

    if (match && /\bthat\b/i.test(original)) {
        const parts = original.match(
            /(?:tell|inform)\s+(?:my\s+)?(.+?)\s+that\s+(.+)/i
        );

        if (parts) {
            return result(
                "whatsapp " + parts[1] + " saying " + parts[2]
            );
        }
    }

    match = original.match(
        /(?:send\s+)?(whatsapp|sms)(?:\s+message)?\s+to\s+(?:my\s+)?(.+?)\s+saying\s+(.+)/i
    );

    if (match) {
        return result(
            match[1].toLowerCase() + " " +
            match[2] + " saying " + match[3]
        );
    }

    // 8. Opening applications
    const apps = [
        "youtube",
        "whatsapp",
        "gmail",
        "google",
        "maps",
        "calendar"
    ];

    for (const app of apps) {
        if (
            input.includes(app) &&
            /open|launch|start|visit|go to/.test(input)
        ) {
            return result("open " + app);
        }
    }

    if (/watch.*video|watch.*youtube/.test(input)) {
        return result("open youtube");
    }

    if (/check.*email|check.*mail/.test(input)) {
        return result("open gmail");
    }

    // 9. Reminders
    match = original.match(
        /(?:remind me to|remind me about|set a reminder to|set a reminder for)\s+(.+)/i
    );

    if (match) {
        return result("remind " + match[1]);
    }

    // 10. Calendar events
    match = original.match(
        /(?:schedule|add an event|create an event|add to my calendar)\s+(.+)/i
    );

    if (match) {
        return result("calendar " + match[1]);
    }

    // 11. Reading text
    if (/read.*(?:whatsapp|sms|latest message)/i.test(input)) {
        return result(
            "",
            "I cannot access private messages. Please paste the message here."
        );
    }

    match = original.match(
        /(?:read aloud|read this|read the following)\s*:?\s+(.+)/i
    );

    if (match) {
        return result("read " + match[1]);
    }

    // 12. Greetings
    if (/^(hello|hi|hey|good morning|good evening)$/.test(input)) {
        const greetings = {
            "en-IN": "Hello! I am Sahaay AI. How can I help you?",
            "kn-IN": "ನಮಸ್ಕಾರ! ನಾನು ಸಹಾಯ AI. ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?",
            "hi-IN": "नमस्ते! मैं सहाय AI हूँ। मैं आपकी कैसे मदद करूँ?"
        };

        return result("", greetings[language] || greetings["en-IN"]);
    }

    // 13. Help
    if (/what can you do|help me|your features/.test(input)) {
        return result(
            "",
            "I can help you prepare calls and messages, create reminders, open applications and adjust text size."
        );
    }

    // 14. Fallback response
    return result(
        "",
        "I could not understand your request. Please try asking in a different way."
    );
}
