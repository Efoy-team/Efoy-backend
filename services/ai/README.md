# AI Service

This service will host the Zemede agent for backend-assisted patient interactions.
The agent will use backend tools for patient data and will not access PostgreSQL directly.
Service code has not been added yet.
See [Section 7](../../docs/architecture/backend-architecture.md#7-servicesai-python-fastapi-and-langgraph) of the backend architecture document.

## Structure

```text
services/ai/
├── app/
│   ├── main.py
│   ├── api/
│   │   ├── deps.py                          service-token check
│   │   └── routes/
│   │       ├── health.py
│   │       ├── sessions.py                  POST /sessions, /{id}/message, /{id}/end
│   │       └── summaries.py                 grounded progress summaries
│   ├── core/
│   │   ├── config.py
│   │   ├── logging.py                       never log patient content
│   │   └── errors.py
│   ├── schemas/                             Pydantic models: requests and validated outputs
│   │   ├── session.py
│   │   ├── message.py
│   │   ├── journal.py                       structured journal, unknown fields allowed
│   │   ├── summary.py
│   │   └── safety.py
│   ├── agent/
│   │   ├── state.py                         conversation state schema
│   │   ├── graph.py                         builds the LangGraph graph
│   │   ├── routing.py                       conditional edges: clarify, continue, finish, crisis
│   │   ├── checkpointer.py                  short-lived session state in Redis with a TTL
│   │   ├── nodes/                           one file per SRS node
│   │   │   ├── initialize_session.py
│   │   │   ├── validate_permissions.py
│   │   │   ├── load_restrictions.py
│   │   │   ├── load_questions.py
│   │   │   ├── load_context.py
│   │   │   ├── select_question.py
│   │   │   ├── generate_response.py
│   │   │   ├── receive_input.py
│   │   │   ├── safety_evaluation.py
│   │   │   ├── analyze_response.py
│   │   │   ├── decide_next_action.py
│   │   │   ├── generate_followup.py
│   │   │   ├── generate_journal.py
│   │   │   ├── validate_journal.py
│   │   │   ├── save_journal.py
│   │   │   ├── crisis_response.py
│   │   │   └── end_session.py
│   │   ├── memory/
│   │   │   ├── short_term.py                current conversation only
│   │   │   └── long_term.py                 retrieval through backend tools, consent-checked
│   │   └── prompts/                         versioned text files, not code
│   │       ├── system.md
│   │       ├── followup.md
│   │       ├── journal.md
│   │       ├── summary.md
│   │       └── crisis.md
│   ├── tools/                               the only way the agent touches patient data
│   │   ├── backend_client.py                authenticated HTTP client for /internal/ai-tools
│   │   ├── get_patient_context.py
│   │   ├── get_patient_preferences.py
│   │   ├── get_journal_questions.py
│   │   ├── get_previous_journals.py
│   │   ├── get_assigned_exercises.py
│   │   ├── save_journal.py
│   │   ├── record_exercise_response.py
│   │   ├── generate_summary.py
│   │   └── end_session.py
│   ├── llm/
│   │   ├── base.py                          provider interface
│   │   └── gemini.py                        replaceable
│   ├── safety/
│   │   ├── policies.py                      what Zemede must never do: diagnose, prescribe
│   │   ├── crisis_workflow.py               predefined response, clinically reviewed
│   │   └── disclaimers.py
│   └── utils/
├── tests/
│   ├── conftest.py
│   ├── unit/                                nodes, routing, validators
│   ├── graph/                               end-to-end conversation flows with a fake LLM
│   └── security/                            prompt injection, cross-patient isolation
├── evals/
│   ├── datasets/                            synthetic cases: normal, follow-up, incomplete, safety
│   ├── run_evals.py
│   └── checklist.md                         expected results
├── docs/
│   ├── state-schema.md
│   ├── graph-flow.md
│   ├── safety-behavior.md
│   └── prompt-changelog.md
├── requirements.txt, requirements-dev.txt, pyproject.toml
├── Dockerfile, .dockerignore, .env.example
└── README.md
```

## Rules

- It never connects to PostgreSQL. All patient data access goes through `tools/`.
- Prompts are files in `agent/prompts/`, reviewed like code and listed in `docs/prompt-changelog.md`.
- Tests and evals use a fake LLM. No real API calls in CI.
- Test data is synthetic only (SRS section 13.7).
