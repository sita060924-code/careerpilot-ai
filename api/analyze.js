
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured."
      });
    }

    const { resume, jobDescription } = req.body || {};

    if (
      typeof resume !== "string" ||
      typeof jobDescription !== "string" ||
      !resume.trim() ||
      !jobDescription.trim()
    ) {
      return res.status(400).json({
        error: "Please provide both resume and job description."
      });
    }

    if (resume.length > 20000 || jobDescription.length > 15000) {
      return res.status(400).json({
        error: "Your text is too long. Please shorten it."
      });
    }

    const prompt = `
You are CareerPilot AI, a professional career coach.

Analyze this resume for a student or fresh graduate
applying for internships and entry-level jobs.

RESUME:
${resume}

JOB DESCRIPTION:
${jobDescription}

Return ONLY valid JSON in this exact format:

{
  "ats_score": 75,
  "summary": "A short resume analysis.",
  "strengths": [
    "Strength one",
    "Strength two"
  ],
  "missing_keywords": [
    "Keyword one",
    "Keyword two"
  ],
  "improvements": [
    "Suggestion one",
    "Suggestion two"
  ]
}

Give honest, constructive feedback.
Do not invent qualifications or experience.
The ATS score is an estimate, not a real employer ATS result.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.3
          }
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", result);
      return res.status(502).json({
        error: "Gemini could not analyze the resume. Please try again."
      });
    }

    const generatedText =
      result.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("");

    if (!generatedText) {
      throw new Error("Empty response from Gemini.");
    }

    const analysis = JSON.parse(generatedText);

    return res.status(200).json(analysis);

  } catch (error) {
    console.error("Analysis error:", error);

    return res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
};
