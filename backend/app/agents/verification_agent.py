"""AGENT 4 — OWNERSHIP VERIFICATION AGENT.

Responsibilities:
- Initiate private verification workflow
- Generate relevant questions from finder's protected item metadata
- Never leak protected details from the found-item report in the question text
- Evaluate claimant answers against private metadata
- Flag suspicious or uncertain claims
- Never automatically release an item based solely on AI confidence; route to admin review
"""

from typing import Any
from ..models import FoundItem, LostItem, MatchRecord
from .intake_agent import tokenize_and_normalize


class OwnershipVerificationAgent:
    """Generates non-leaking verification questions and scores claimant responses."""

    name = "Ownership Verification Agent"

    def generate_questions(self, match: MatchRecord) -> list[dict[str, Any]]:
        found: FoundItem = match.found_item
        lost: LostItem = match.lost_item
        questions: list[dict[str, Any]] = []

        private_details = (found.distinctive_characteristics or "").strip()
        private_tokens = tokenize_and_normalize(private_details)

        # Q1: Always ask about private distinctive marks / contents / screen / sticker / engraving
        questions.append(
            {
                "id": "q_distinctive",
                "question": (
                    f"Describe any private or distinctive feature of this {found.category.lower()} "
                    "(e.g., lockscreen/wallpaper, stickers, scratches, contents inside, engraving, or tags) "
                    "that wasn't visible in the public summary."
                ),
                "hint_category": "Distinctive Characteristics",
                "expected_keywords": private_tokens or tokenize_and_normalize(lost.identifying_characteristics or lost.distinctive_features),
                "expected_raw": private_details,
            }
        )

        # Q2: Brand / Model / Color verification if present in found report
        brand_color_tokens = tokenize_and_normalize(f"{found.brand} {found.color}")
        questions.append(
            {
                "id": "q_make_detail",
                "question": (
                    f"What is the exact brand, model, or material/color accent of your {found.category.lower()}?"
                ),
                "hint_category": "Make & Appearance",
                "expected_keywords": brand_color_tokens or tokenize_and_normalize(found.title),
                "expected_raw": f"{found.brand} {found.color}".strip(),
            }
        )

        # Q3: Time & exact sub-location context
        loc_tokens = tokenize_and_normalize(f"{found.location_name} {found.location_detail}")
        questions.append(
            {
                "id": "q_context",
                "question": (
                    "Approximately what time and specific spot (floor, room, counter, or row) "
                    "do you believe you misplaced it?"
                ),
                "hint_category": "Loss Context",
                "expected_keywords": loc_tokens,
                "expected_raw": f"{found.location_name} {found.location_detail}".strip(),
            }
        )

        return questions

    def sanitize_questions_for_claimant(self, questions: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Strip expected answers/keywords before returning questions to the claimant."""
        return [
            {
                "id": q["id"],
                "question": q["question"],
                "hint_category": q.get("hint_category", "Verification"),
            }
            for q in questions
        ]

    def evaluate_answers(
        self,
        questions: list[dict[str, Any]],
        answers: list[dict[str, str]],
        match: MatchRecord,
    ) -> dict[str, Any]:
        answer_map = {a["id"]: (a.get("answer") or "").strip() for a in answers}
        per_question_scores: list[float] = []
        notes: list[str] = []
        suspicious_flags: list[str] = []

        for q in questions:
            qid = q["id"]
            ans_text = answer_map.get(qid, "")
            if len(ans_text) < 3:
                per_question_scores.append(0.0)
                suspicious_flags.append(f"Missing or overly brief answer for {q.get('hint_category', qid)}")
                continue

            ans_tokens = set(tokenize_and_normalize(ans_text))
            expected_tokens = set(q.get("expected_keywords") or [])

            if not expected_tokens:
                # Neutral partial score when finder left a field blank
                q_score = 0.65 if len(ans_tokens) >= 2 else 0.4
                per_question_scores.append(q_score)
                notes.append(f"{q.get('hint_category')}: Detailed response recorded for admin review.")
                continue

            exact_hits = ans_tokens & expected_tokens
            partial_hits = 0.0
            for at in ans_tokens:
                if at in expected_tokens:
                    continue
                if any((len(at) >= 4 and len(et) >= 4 and (at in et or et in at)) for et in expected_tokens):
                    partial_hits += 0.5

            denom = max(1.0, min(4.0, float(len(expected_tokens))))
            q_score = min(1.0, (len(exact_hits) + partial_hits) / denom)
            per_question_scores.append(q_score)

            if q_score >= 0.55:
                notes.append(
                    f"{q.get('hint_category')}: Strong alignment ({len(exact_hits)} key details matched)."
                )
            elif q_score >= 0.25:
                notes.append(f"{q.get('hint_category')}: Partial overlap; requires admin verification.")
            else:
                notes.append(f"{q.get('hint_category')}: Answer did not match protected metadata.")
                if qid == "q_distinctive":
                    suspicious_flags.append("Private distinctive characteristic answer mismatched protected finder notes")

        overall_score = round((sum(per_question_scores) / max(1, len(per_question_scores))) * 100.0, 1)

        # Check for very generic / copy-paste answers across all questions
        distinct_answers = {v.lower() for v in answer_map.values() if v}
        if len(distinct_answers) <= 1 and len(questions) > 1:
            suspicious_flags.append("Identical/repetitive text submitted across verification questions")
            overall_score = min(overall_score, 25.0)

        if overall_score < 45.0 and not suspicious_flags:
            suspicious_flags.append(f"Low verification confidence ({overall_score}%)")

        flagged = len(suspicious_flags) > 0 or overall_score < 55.0

        return {
            "ai_verification_score": overall_score,
            "flagged_suspicious": flagged,
            "flag_reason": "; ".join(suspicious_flags),
            "ai_verification_notes": " | ".join(notes)
            + " | Policy: Final release always requires Administrator approval.",
        }
