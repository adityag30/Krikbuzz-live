
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const moderateMessage = async (text) => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: `
                You are a chat moderation system for a cricket application.

                Review the following user message.

                Reject messages containing:
                - Threats or encouragement of violence
                - Hate speech or discriminatory abuse
                - Harassment or targeted personal attacks
                - Sexual exploitation or explicit abusive content

                Ordinary cricket banter, friendly teasing and criticism of players
                should be allowed.

                Return ONLY one word:
                APPROVED
                or
                REJECTED

                Message:
                ${text}
            `
        });

        const result = response.text.trim().toUpperCase();

        return result === "APPROVED" ? "approved" : "rejected";

    } catch (error) {
        console.error("Gemini moderation failed:");
        console.error("Message:", error.message);
        console.error("Status:", error.status);
        console.error("Details:", error);
    
        throw new Error("Moderation service unavailable");
    }
};

module.exports = {
    moderateMessage
};
