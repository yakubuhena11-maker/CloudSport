# CloudSport Requirement Roadmap

Status: **done** = implemented and usable, **partial** = foundation or limited implementation exists, **not started** = no implementation beyond requirements.

| Section | Stage | Status | Notes |
|---|---|---|---|
| A. User account & profile | 1 | Partial | Account foundation implemented; profile, deletion, devices and alerts remain |
| A1. Account management | 1 | Partial | Registration, login/logout, verification, reset and change password implemented; phone verification, profile, deletion and device management remain |
| A2. User profile settings | 2 | Not started | No persisted preference model/UI yet |
| A3. Security settings | 2 | Partial | JWT sessions, password strength and logout-all; 2FA and suspicious-login alerts remain |
| B. Sports & competitions | 2 | Partial | Premier League fixture ingestion; extensible competition data remains |
| B1. Supported sports | 2 | Partial | Football/Premier League only |
| B2. Future sports | 4+ | Not started | |
| B3. Competition management | 3 | Not started | |
| B4. Sport extensibility | 3 | Partial | Provider code is separate, but not yet a generic sport registry |
| C. Game/match information | 2 | Partial | Basic fixture, team, league, date and status data |
| C1. Basic match information | 2 | Partial | Core fields only |
| C2. Historical information | 3 | Partial | H2H context is fetched for prediction requests |
| C3. Advanced statistics | 3 | Partial | Limited team form data |
| C4. Match events | 4 | Not started | |
| D. Prediction markets & analytics | 3 | Partial | Football match result only |
| D1. Football | 3 | Partial | Match winner prediction; other markets remain |
| D2. Basketball | 5+ | Not started | |
| D3. Tennis | 5+ | Not started | |
| D4. Future markets | 5+ | Not started | |
| E. AI prediction engine | 2 | Partial | Claude/rule fallback, probability, explanation and model version |
| E1. Data analysis | 3 | Partial | Recent form, H2H and team statistics |
| E2. Prediction output | 2 | Partial | Output includes estimate, explanation, uncertainty and model version |
| E3. Model management | 5 | Not started | |
| E4. Prediction transparency | 2 | Partial | Explainable rule/fallback and AI prompt output |
| F. AI user request system | 6 | Not started | |
| F1-F4. Natural language requests | 6 | Not started | |
| G. AI risk & preference settings | 3 | Not started | |
| G1-G4. Risk modes and custom filters | 3 | Not started | |
| H. Ticket generator / ticket analysis | 2 | Partial | In-memory draft ticket add/remove/list/delete and combined probability |
| H1. Ticket functions | 3 | Partial | Create/list/view/delete; save, duplicate, rename, share and export remain |
| H2. Ticket information | 3 | Partial | Core selections and combined probability |
| H3. Ticket analysis | 4 | Not started | |
| I. Ticket types | 4 | Partial | Draft and manual ticket concepts only |
| J. Ticket builder settings | 4 | Not started | |
| K. Smart ticket generator | 5 | Not started | |
| L. Ticket history & performance | 5 | Not started | |
| L1-L3. History and analytics | 5 | Not started | |
| M. Favorites | 3 | Not started | |
| N. Search & filter | 4 | Not started | |
| O. Live match analysis | 7 | Not started | |
| O1-O3. Live information and timeline | 7 | Not started | |
| P. Notifications | 6 | Not started | |
| Q. Responsible-use & safety | 1 | Partial | Disclaimers and no-wagering scope documented |
| R. Premium/subscription system | 8 | Not started | |
| R1-R3. Plans and subscription management | 8 | Not started | Requires a payment provider |
| S. Admin dashboard | 7 | Not started | |
| S1-S5. Admin management | 7 | Not started | |
| T. Data management | 3 | Partial | External fixture/provider integration; no validation pipeline |
| T1-T2. Data and quality | 3 | Partial | Basic normalization; missing/duplicate/freshness monitoring remain |
| U. AI admin settings | 8 | Not started | |
| V. System settings | 8 | Not started | |
| W. Dashboard & UX | 2 | Partial | Today's fixture dashboard and responsive account screens |
| W1. Main dashboard | 2 | Partial | Fixtures and generated predictions |
| W2. Personalized dashboard | 6 | Not started | |
| X. Sharing & social features | 8 | Not started | |
| Y. Analytics & reporting | 7 | Not started | |
| Y1-Y2. User/admin analytics | 7 | Not started | |
| Z. Audit & system logging | 3 | Partial | Login history only |
| AA. Error handling & reliability | 3 | Partial | API and UI error handling; health endpoint only |
| AB. Data privacy | 3 | Partial | Password hashing, access control, reset; privacy/export/deletion policies remain |
| AC. API & integration layer | 3 | Partial | REST, sports API and AI integration; payments remain |
| C1. Sports data | 3 | Partial | Fixture/team/context APIs |
| C2. AI/ML | 3 | Partial | AI provider and fallback |
| C3. Payments | 8 | Not started | Requires payment provider |
| AD. Internationalization | 8 | Not started | |
| AE. Mobile experience | 1 | Partial | Responsive React web; native apps/push remain |
| AF. Explain my ticket | 5 | Not started | |
| AG. AI match comparison | 5 | Not started | |
| AH. Prediction history timeline | 6 | Not started | |
| AI. Model vs reality | 6 | Not started | |
| AJ. AI "why not?" analysis | 6 | Not started | |
| AK. What-if analysis | 7 | Not started | |
| AL. Confidence comparison | 5 | Not started | |
| AM. Correlation detection | 5 | Not started | |
| AN. Data freshness indicator | 4 | Not started | |
| AO. AI quality & safety controls | 3 | Partial | Rule/fallback and disclaimers; generated-output logging remains |
| AP. Feature flags & rollout | 8 | Not started | |
| AQ. Feedback & issue reporting | 8 | Not started | |
| AR. Search/recommendation personalization | 6 | Not started | |
| AS. Content & educational center | 7 | Not started | |
| AT. System observability | 7 | Not started | |
