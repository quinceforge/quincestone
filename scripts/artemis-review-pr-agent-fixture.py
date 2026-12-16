"""Run the pinned PR-Agent fixture with Ollama schema enforcement."""

import asyncio
import json
import os
import runpy
from pathlib import Path
from unittest.mock import patch

from pr_agent.algo.ai_handlers.litellm_ai_handler import LiteLLMAIHandler
from pr_agent.algo.instruction_context import append_protected_system_instructions
from pr_agent.cli import run
from pr_agent.commands.pr_reviewer import PRReviewer

ARTEMIS = runpy.run_path(str(Path(__file__).with_name("artemis-review.py")))
MODEL = ARTEMIS["MODEL"]
SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["review"],
    "properties": {
        "review": {
            "type": "object",
            "additionalProperties": False,
            "required": [
                "estimated_effort_to_review_[1-5]",
                "relevant_tests",
                "security_concerns",
                "key_issues_to_review",
            ],
            "properties": {
                "estimated_effort_to_review_[1-5]": {"type": "integer", "minimum": 1, "maximum": 5},
                "relevant_tests": {"enum": ["Yes", "No"]},
                "security_concerns": {"type": "string", "minLength": 1, "maxLength": 240},
                "key_issues_to_review": {
                    "type": "array",
                    "maxItems": 1,
                    "items": {
                        "type": "object",
                        "additionalProperties": False,
                        "required": ["relevant_file", "issue_header", "issue_content", "start_line", "end_line"],
                        "properties": {
                            "relevant_file": {"const": "fixture.ts"},
                            "issue_header": {"type": "string", "minLength": 1, "maxLength": 80},
                            "issue_content": {"type": "string", "minLength": 1, "maxLength": 240},
                            "start_line": {"const": 1},
                            "end_line": {"const": 1},
                        },
                    },
                },
            },
        },
    },
}


async def constrained_completion(_handler, model, system, user, temperature=0.2, img_path=None):
    if model != f"ollama/{MODEL}" or img_path is not None:
        raise ValueError("Unexpected model or input in the local fixture")
    system = append_protected_system_instructions(system) + (
        "\nReturn only an object conforming to the supplied JSON schema. "
        "JSON is also valid YAML. Keep the findings concise."
    )
    result = await asyncio.to_thread(
        ARTEMIS["api_json"],
        "/api/generate",
        {
            "model": MODEL,
            "system": system,
            "prompt": user,
            "format": SCHEMA,
            "stream": False,
            "options": {
                "num_ctx": ARTEMIS["NUM_CTX"],
                "num_predict": 768,
                "temperature": 0,
                "repeat_penalty": 1.15,
            },
        },
    )
    response = result.get("response")
    if (result.get("model") != MODEL or result.get("done") is not True
            or result.get("done_reason") != "stop" or not isinstance(response, str)):
        raise ValueError("Incomplete or unexpected PR-Agent fixture inference")
    return response, "stop"


def main():
    validated = 0
    validate = PRReviewer._validate_review_schema

    def require_valid_review(reviewer, data):
        nonlocal validated
        if not validate(reviewer, data):
            raise ValueError("PR-Agent fixture output failed upstream schema validation")
        validated += 1
        return True

    with (
        patch.object(LiteLLMAIHandler, "chat_completion", constrained_completion),
        patch.object(PRReviewer, "_validate_review_schema", require_valid_review),
    ):
        result = run(["--pr_url", "main", "review"])

    if result or validated != 1 or not Path("review.md").stat().st_size:
        raise SystemExit("PR-Agent fixture did not produce one schema-valid review")
    record = {
        "source": os.environ["REVIEW_SOURCE"],
        "provider": "local",
        "model": MODEL,
        "schema_valid": True,
        "acceptance": False,
    }
    Path(os.environ["RUNNER_TEMP"], "pr-agent-fixture-validation.json").write_text(
        json.dumps(record, indent=2) + "\n", encoding="utf-8"
    )
    print("PR-Agent fixture passed upstream schema validation.")


if __name__ == "__main__":
    main()
