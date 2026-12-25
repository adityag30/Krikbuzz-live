const { askMatchQuestion } = require("../services/askService");

const askMatch = async (req, res) => {
    try {
        const { question } = req.body;
        const { id } = req.params;

        // Validate the question
        if (
            !question ||
            typeof question !== "string" ||
            !question.trim()
        ) {
            return res.status(400).json({
                message: "Please provide a valid question"
            });
        }

        if (question.trim().length > 500) {
            return res.status(400).json({
                message: "Question cannot exceed 500 characters"
            });
        }

        const answer = await askMatchQuestion(
            id,
            question.trim()
        );

        return res.status(200).json({
            answer
        });

    } catch (error) {
        console.error("Ask Match Controller Error:", error.message);

        if (error.message === "Match not found") {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        return res.status(503).json({
            message: "Unable to generate an answer right now"
        });
    }
};

module.exports = { askMatch };
