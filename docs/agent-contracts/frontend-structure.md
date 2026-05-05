# Frontend Folder Structure Contract

frontend/
├── app/
│   ├── recruiter/
│   ├── candidate/
│   └── admin/
├── components/
├── lib/
└── styles/

Rules:
- Candidate code never imports recruiter components
- Pages stay thin, logic goes in components/hooks
