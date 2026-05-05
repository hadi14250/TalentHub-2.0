# Backend Folder Structure Contract

Agents must follow this structure exactly.

backend/src/
├── auth/
├── users/
├── jobs/
├── questions/
├── candidates/
├── videos/
├── reviews/
└── common/

Rules:
- Controllers contain no business logic
- Services own workflows
- DTOs are required for all inputs
- No cross-module imports except via public services
