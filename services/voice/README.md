# Voice Service

Speech-to-text and text-to-speech for the Efoy backend.
The NestJS API will call this stateless service; it will not keep patient audio or use a database.
Service code has not been added yet.
See [Section 6](../../docs/architecture/backend-architecture.md#6-servicesvoice-python-fastapi) of the backend architecture document.

## Structure

```text
services/voice/
├── app/
│   ├── main.py
│   ├── api/
│   │   ├── deps.py                          service-token check
│   │   └── routes/
│   │       ├── health.py
│   │       ├── stt.py                       POST /stt
│   │       └── tts.py                       POST /tts
│   ├── core/
│   │   ├── config.py                        settings from environment
│   │   ├── logging.py                       no audio or transcripts in logs
│   │   └── errors.py
│   ├── schemas/
│   │   ├── stt.py
│   │   └── tts.py
│   ├── services/
│   │   ├── stt_service.py
│   │   ├── tts_service.py
│   │   ├── audio_service.py                 format and duration checks, temp file cleanup
│   │   └── language_service.py              English and Amharic handling
│   ├── providers/
│   │   ├── base.py                          provider interfaces
│   │   ├── stt_provider.py
│   │   └── tts_provider.py                  providers swap without touching services
│   └── utils/
│       ├── audio_validation.py
│       └── file_handling.py
├── tests/
│   ├── conftest.py
│   ├── test_health.py
│   ├── test_stt.py
│   ├── test_tts.py
│   └── test_audio.py
├── samples/README.md                        synthetic phrases only
├── docs/
│   ├── provider-evaluation.md
│   ├── api-documentation.md
│   ├── integration-guide.md
│   └── testing-report.md
├── requirements.txt, requirements-dev.txt
├── pyproject.toml                           ruff and pytest configuration
├── Dockerfile, .dockerignore
├── .env.example
└── README.md
```

## Rules

- Speech only. Stateless, no database, no stored patient audio.
- Every package folder under `app/` and `tests/` also contains an `__init__.py`.
