# ==================== GROQ INTEGRATION ====================
# Using free Llama model via Groq API
# Get your free API key at: https://console.groq.com

import re
import json
import logging

from groq import Groq
from config import settings

logger = logging.getLogger(__name__)

# ==================== GROQ CLIENT ====================

if not settings.groq_api_key:
    logger.error("[Groq] GROQ_API_KEY not found in environment variables")

groq_client = Groq(api_key=settings.groq_api_key)

def _get_eval_models() -> list[str]:
    """Return prioritized list of Groq models to try."""
    configured = getattr(settings, "groq_model", "")
    candidates = [
        configured,
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "qwen/qwen3.8-27b",
        "llama-3.3-70b-versatile",
    ]
    # Remove empty/duplicate while preserving order
    seen = set()
    result = []
    for m in candidates:
        if m and m not in seen:
            seen.add(m)
            result.append(m)
    return result


async def evaluate_interview_with_llama(
    candidate_name: str,
    role: str,
    interview_type: str,
    transcript: str,
) -> dict:
    """
    Evaluate an interview transcript using Groq's Llama 3.3 model.
    Returns a dict with scores and feedback.
    """
    try:
        logger.info(f"[Groq] Evaluating interview for {candidate_name}")

        if not settings.groq_api_key:
            raise ValueError(
                "GROQ_API_KEY not configured. "
                "Please set up Groq API key at https://console.groq.com"
            )

        evaluation_prompt = f"""You are a Multi-Agent Interview Evaluation System consisting of three expert agents. Analyze this interview transcript and provide a structured, multi-dimensional evaluation.

CANDIDATE: {candidate_name}
ROLE: {role}
INTERVIEW TYPE: {interview_type}

TRANSCRIPT:
{transcript}

AGENT 1 (Technical Depth): Evaluates technical correctness, problem-solving quality, and understanding of concepts.
AGENT 2 (Communication Clarity): Evaluates explanation quality, structure, and clarity.
AGENT 3 (Confidence & Delivery): Evaluates tone, confidence, fluency, and hesitation.

Provide a JSON response with EXACTLY this structure (no additional text, just JSON):
{{
  "overall_score": 7.5,
  "problem_solving": 7,
  "communication": 8,
  "technical_depth": 7,
  "adaptability": 8,
  "full_report": "Overall summary of the candidate's performance...",
  "groq_feedback": {{
    "agent_1_feedback": "Agent 1 notes on technical correctness and depth...",
    "agent_2_feedback": "Agent 2 notes on communication structure and clarity...",
    "agent_3_feedback": "Agent 3 notes on delivery, fluency, and confidence...",
    "strengths": ["Strength 1", "Strength 2"],
    "areas_of_improvement": ["Area 1", "Area 2"],
    "actionable_suggestions": ["Suggestion 1", "Suggestion 2"]
  }}
}}

Score Interpretation:
- 0-2: Fail (No meaningful answers, silent, or completely irrelevant)
- 3-4: Poor (Very brief, lacks depth, mostly incorrect)
- 5-6: Average (Basic understanding, some flaws in communication or technical depth)
- 7-8: Good (Solid answers, clear communication, minor errors)
- 9-10: Outstanding (Exceptional depth, flawless communication)

CRITICAL SCORING RULES:
1. If the candidate provides NO meaningful answers, remains mostly silent, or gives 1-word responses to complex questions, their scores MUST be between 0 and 2. DO NOT default to giving a 6 or 7.
2. Be extremely strict. Do not award points just for participation. 
3. If the transcript is very short or the user dodges questions, score them a 0 or 1 across the board.

Evaluate based on:
1. Problem-solving approach
2. Technical knowledge and depth
3. Communication clarity
4. Ability to adapt and improve based on feedback
5. Overall fit for the role"""

        models_to_try = _get_eval_models()
        completion = None
        last_error = None

        for model_name in models_to_try:
            try:
                logger.info(f"[Groq] Calling Groq API with model: {model_name}...")
                completion = groq_client.chat.completions.create(
                    messages=[
                        {
                            "role": "user",
                            "content": evaluation_prompt,
                        }
                    ],
                    model=model_name,
                    temperature=0.7,
                    max_tokens=1024,
                    top_p=1,
                    stream=False,
                    response_format={"type": "json_object"},
                )
                if completion and completion.choices:
                    logger.info(f"[Groq] Successfully generated evaluation using {model_name}")
                    break
            except Exception as model_err:
                logger.warning(f"[Groq] Model {model_name} failed: {model_err}")
                last_error = model_err
                continue

        if not completion or not completion.choices:
            raise last_error or RuntimeError("All available Groq evaluation models failed.")

        response_text = completion.choices[0].message.content or ""
        logger.info("[Groq] Received response from Groq API")

        # Extract JSON from response
        json_match = re.search(r"\{[\s\S]*\}", response_text)
        if not json_match:
            logger.error(
                f"[Groq] Could not extract JSON from response: {response_text[:200]}"
            )
            raise ValueError(
                "Failed to parse AI evaluation response. "
                "The AI did not return valid JSON."
            )

        evaluation = json.loads(json_match.group(0))

        logger.info(f"[Groq] Evaluation complete: {evaluation.get('overall_score')}/10")
        return evaluation

    except Exception as error:
        logger.error(f"[Groq] Evaluation error: {error}")
        # Re-raise the error — no hardcoded fallbacks
        raise


async def extract_resume_json(raw_text: str) -> str:
    """
    Extract structured JSON data (skills, projects, experience) from a raw resume text using Groq's Llama 3.3 model.
    """
    try:
        logger.info("[Groq] Extracting JSON from raw resume text")

        if not settings.groq_api_key:
            raise ValueError("GROQ_API_KEY not configured.")

        extraction_prompt = f"""You are an expert Resume Parser. Your task is to extract structured information from the following raw resume text and output it as a valid JSON object. Do NOT include any markdown formatting, explanations, or additional text. Just output the raw JSON.

RAW RESUME TEXT:
{raw_text}

Extract the information into the EXACT following JSON structure. If any information is missing from the resume, use an empty list [] or null.

{{
  "personal_info": {{
    "name": "Extracted Name",
    "email": "Extracted Email",
    "phone": "Extracted Phone"
  }},
  "skills": ["Skill 1", "Skill 2"],
  "experience": [
    {{
      "company": "Company Name",
      "role": "Job Title",
      "duration": "Duration (e.g., Jan 2020 - Present)",
      "description": "Brief summary of responsibilities"
    }}
  ],
  "projects": [
    {{
      "name": "Project Name",
      "description": "Brief description of the project and technologies used"
    }}
  ],
  "education": [
    {{
      "institution": "University/College Name",
      "degree": "Degree Name",
      "graduation_year": "Year"
    }}
  ]
}}"""

        models_to_try = _get_eval_models()
        completion = None
        for model_name in models_to_try:
            try:
                completion = groq_client.chat.completions.create(
                    messages=[
                        {
                            "role": "user",
                            "content": extraction_prompt,
                        }
                    ],
                    model=model_name,
                    temperature=0.1,  # Low temperature for deterministic output
                    max_tokens=2048,
                    top_p=1,
                    stream=False,
                    response_format={"type": "json_object"},
                )
                if completion and completion.choices:
                    break
            except Exception as model_err:
                logger.warning(f"[Groq] Model {model_name} failed for resume extraction: {model_err}")
                continue

        if not completion or not completion.choices:
            return "{}"

        response_text = completion.choices[0].message.content or ""
        
        # Extract JSON from response
        json_match = re.search(r"\{[\s\S]*\}", response_text)
        if not json_match:
            logger.error(f"[Groq] Could not extract JSON from response: {response_text[:200]}")
            return "{}"

        # Validate that it's valid JSON
        parsed_json = json.loads(json_match.group(0))
        return json.dumps(parsed_json)

    except Exception as error:
        logger.error(f"[Groq] Resume extraction error: {error}")
        return "{}"
