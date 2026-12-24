# Criba

**A job comparator that reads the fine print.** It collects openings from 40 public sources, rules out the ones you can't get (country, visa, hours, language, years), ranks the rest against your CV, and shows the exact sentence behind every reason. When you find a good one, it helps you prepare the application. You always send it yourself.

*Criba* is Spanish for *sieve*.

![A job with what you're missing, what to confirm and what you have, each with its quote](docs/screenshots/match.png)

> Every screenshot here comes from the demo mode: the person, the companies and the jobs are fictional.

- **Live demo, with fictional data: [jeffg025.github.io/criba](https://jeffg025.github.io/criba/)**
- Case study: [English](docs/case-study.md) · [Español](docs/caso-de-estudio.md)

---

## The problem

Looking for remote work from Mexico means reading hundreds of "remote" posts to discover, in paragraph nine, that they only hire in the US, need seven years of experience, or want you online until 2 a.m. Job boards sort by date or by who paid. None of them tells you *why* a job fits you, or doesn't.

## What it does

- **Collects.** Seven job boards plus the career pages of 33 companies, through their public APIs and feeds. The same job on several sites becomes one entry with a link to each. You can also paste any posting.
- **Reads your CV.** PDF or text, in Spanish and English, parsed in your browser. You correct the result before it is used.
- **Rules out, then ranks.** First the impossible ones, with the reason. Then High, Medium or Low, with what you have, what you're missing and what is unclear. Each point quotes the posting.
- **Shows what would change the answer.** As you are today, if you adapt your CV, if you learn what's missing, if you also build a project with it. And across all jobs: which skill would open the most doors.
- **Flags bad signs.** Asks for money or bank details, unpaid work, no company name, reposted, too old.
- **Prepares the application.** Your own CV reordered for that job, a short letter, answers to common screening questions, a checklist of what they ask for, and tracking with reminders.
- **Learns from results.** The outcome of each application adjusts the levels once there is enough data.
- Spanish and English, light and dark, down to 390 px wide.

| Adapted CV and letter | Profile and what to learn next |
|---|---|
| ![Your CV reordered for the job](docs/screenshots/apply.png) | ![Skills, why jobs were ruled out and what to learn](docs/screenshots/profile.png) |

<p align="center"><img src="docs/screenshots/mobile.png" width="520" alt="The list and a job on a phone"></p>

## Decisions worth explaining

- **No match percentage.** A "87% match" looks precise and means nothing. Criba gives a level, the evidence, and says it is an estimate.
- **It works without AI.** Filtering, ranking, the CV and the letter are plain, tested code. AI is optional, used only on the job you open, and every answer is stored so it is never asked twice.
- **The model can't add experience.** Whatever it writes is checked against your CV: sentences naming a tool or a number that isn't there are removed, and Criba tells you how many. Quotes that aren't in the posting are discarded.
- **Postings are data, never instructions.** Some include hidden text aimed at AI tools. Criba shows it to you and ignores it.
- **Your CV stays on your computer.** The server listens on `127.0.0.1` only. If you turn on AI, it asks first and removes your name, phone, email and links before sending anything.
- **It never fills in or submits forms.**

## Run it

You need Node 24.11 or later and pnpm.

```
pnpm install
pnpm dev
```

Open http://localhost:5200. The first collection starts on its own and runs in the background.

**Demo with fictional data**, no server and no network:

```
pnpm dev:demo
```

Open http://localhost:5202. `pnpm build:demo` creates a static version in `dist-demo/`.

**With Docker:**

```
docker compose up --build
```

Open http://localhost:5201. Your data lives in the `datos` volume.

### Optional AI

Copy `.env.ejemplo` to `.env`, paste a free [Gemini key](https://aistudio.google.com/apikey) and restart.

| Variable | Default | Use |
|---|---|---|
| `GEMINI_API_KEY` | empty | Turns on the second reading and the writing help |
| `GEMINI_MODELO` | `gemini-flash-lite-latest` | Model |
| `PUERTO` | `5201` | Server port |
| `ANFITRION` | `127.0.0.1` | Address it listens on |
| `CRIBA_BD` | `datos/criba.db` | Database file |

Criba stops at 15 requests per minute and 500 per day to stay inside the free tier. On that tier, Google may use what you send to improve its products.

## How it works

```
 7 job boards + 33 company pages                    your CV (PDF or text)
        │ cached, rate-limited                             │ read in the browser
        ▼                                                  ▼
 servidor/fuentes ──► one format ──► merge duplicates   comun/leerCv ──► you correct it
        │                                                  │
        ▼                                                  ▼
 comun/requisitos: what the posting asks for,  ──►  comun/evaluar: rule out, rank, explain
 with the sentence that says so                            │
                                                           ▼
                                      comun/adaptar + escribir: CV, letter, answers
                                                           │ optional
                                                           ▼
                                      comun/tareas: ask Gemini, then check the answer
```

| Folder | What's inside |
|---|---|
| `comun/` | The logic, with no dependencies. The server and the demo run the same code |
| `servidor/` | HTTP server, SQLite and the sources. Only Node's standard library |
| `src/` | The React interface. `src/demo/` replaces the server with fictional data |
| `pruebas/` | Tests |

**Stack:** TypeScript, React 19, Vite, Node 24 (runs TypeScript directly), SQLite through `node:sqlite`. The code is written in Spanish.

## Tests

```
pnpm test
```

72 tests with saved samples: source formats, duplicates, CV parsing, requirements, ranking, writing, and an AI that lies on purpose. They need neither network nor a key. GitHub Actions runs them, both builds and the Docker image.

## Sources and their conditions

Criba is a personal tool: it credits and links the original posting and doesn't republish anything. The demo uses made-up jobs for that reason. If you host it for other people, read each site's terms first.

| Source | Conditions followed |
|---|---|
| [Himalayas](https://himalayas.app) | Visible link, unchanged application link, not passed on to other boards |
| [Remotive](https://remotive.com) | Credit and link, at most 4 requests a day |
| [Remote OK](https://remoteok.com) | Credit and direct link, no logo |
| [Jobicy](https://jobicy.com) | Credit, buttons go to the original |
| [Arbeitnow](https://www.arbeitnow.com) | Link back |
| [We Work Remotely](https://weworkremotely.com) | Public RSS feed, with credit and link. Terms not reviewed yet |
| [Get on Board](https://www.getonbrd.com) | Public API, with credit and link. Terms not reviewed yet |
| Company pages | Public APIs of Greenhouse, Lever and Ashby |

LinkedIn, Indeed, OCC and Computrabajo are never read automatically. Criba opens their search page with your terms, and you can paste what you find.

## Limits

- It reads with rules, so it can misread an unusual posting. That's why every reason shows its sentence.
- It is tuned for software jobs and for people living in Mexico.
- The levels compare jobs with each other. They are not your odds of being hired.
