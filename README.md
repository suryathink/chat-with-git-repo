# Chat with Git Repo

Index a GitHub repository and ask questions about its code. Answers are generated from the most relevant pieces of the repo and list the files they came from.

Built with Express, Inngest (background jobs), Pinecone (vector search), and OpenAI through LangChain.

## How it works

**Indexing** (`POST /api/index`)

1. Fetch the repo's files from its default branch on GitHub.
2. Split them into chunks of up to 1000 characters, with a 150-character overlap.
3. Embed the chunks with `text-embedding-3-small`.
4. Save them to Pinecone, in a separate namespace for each repo.

**Asking** (`POST /api/chat`)

1. Embed the question and find the 5 closest chunks in the repo's namespace.
2. Send those chunks and the question to `gpt-4o-mini`.
3. Return the answer and its source file paths as the Inngest run's output.

Both endpoints only queue a job. Follow progress and read results in the Inngest dashboard.

## Prerequisites

- Node.js 22 or later
- [nodemon](https://nodemon.io/), used by `npm run dev`: `npm install -g nodemon`
- An OpenAI API key
- A Pinecone API key
- A GitHub token with read access to the repos you want to index

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root:

```
INNGEST_DEV=1
PORT=4509
GITHUB_TOKEN=your_github_token
OPENAI_API_KEY=your_openai_key
PINECONE_API_KEY=your_pinecone_key
PINECONE_INDEX=git-wiki-vectors
```

| Variable | Purpose |
|---|---|
| `INNGEST_DEV` | `1` connects the app to the local Inngest dev server |
| `PORT` | Port the app listens on (required, there is no default) |
| `GITHUB_TOKEN` | Used when a request doesn't include `githubToken` |
| `OPENAI_API_KEY` | Embeddings and answers |
| `PINECONE_API_KEY` | Access to Pinecone |
| `PINECONE_INDEX` | Pinecone index name (defaults to `git-wiki`) |

Restart the app after changing `.env`.

### 3. Create the Pinecone index

Create a **standard dense vector index without a document schema**: 1536 dimensions, cosine metric. You can use the Pinecone console, or run:

```bash
node --env-file=.env --input-type=module -e '
import { Pinecone } from "@pinecone-database/pinecone";
const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
await pc.createIndex({
  name: process.env.PINECONE_INDEX,
  dimension: 1536,
  metric: "cosine",
  spec: { serverless: { cloud: "aws", region: "us-east-1" } },
  waitUntilReady: true,
});
console.log("index ready");
'
```

### 4. Run it

Start the app:

```bash
npm run dev
```

In a second terminal, start the Inngest dev server:

```bash
npx inngest-cli@latest dev -u http://localhost:4509/api/inngest
```

Open <http://localhost:8288/apps> and check that `codebase-chat` is synced.

## Usage

### Index a repo

```bash
curl -X POST http://localhost:4509/api/index \
  -H "Content-Type: application/json" \
  -d '{"repo": "https://github.com/owner/repo"}'
```

`repo` can be a GitHub URL or `owner/repo`. You can also pass `githubToken` to override the one in `.env`.

### Ask a question

Wait for the indexing run to finish, then:

```bash
curl -X POST http://localhost:4509/api/chat \
  -H "Content-Type: application/json" \
  -d '{"repo": "owner/repo", "question": "How does authentication work?"}'
```

To read the answer, open the `ask-question` run at <http://localhost:8288/runs>. Its output includes `answer` and `sources`.

## Project structure

```
src/
├── index.js                  Express app and route setup
├── routes/
│   ├── index.routes.js       POST /api/index
│   └── chat.routes.js        POST /api/chat
├── inngest/
│   ├── client.js             Inngest client
│   ├── index.js              Registered functions
│   └── functions/
│       ├── helloWorld.js     Example function
│       ├── indexRepo.js      Fetch, chunk, and save a repo
│       └── askQuestions.js   Answer a question
└── service/
    ├── github.js             Repo URL parsing and file fetching
    ├── chunker.js            Text splitting
    ├── vectorStore.js        Embeddings, Pinecone save and search
    └── rag.js                Retrieval and answer generation
```

## Limitations

- At most 200 files are indexed per repo. Files over 200 KB, lock files, binaries, and folders such as `node_modules` and `dist` are skipped.
- Re-indexing doesn't remove chunks of files that have since changed or been deleted.
- The GitHub token is sent in the Inngest event data, so it is visible in the Inngest dashboard. Change this before deploying.
- The endpoints have no authentication.

## Troubleshooting

| Problem | Fix |
|---|---|
| Inngest shows "Not Synced" | Check that the URL ends in `/api/inngest` (two n's) and uses the port from `.env` |
| `This index has a document schema` | Create a standard vector index (setup step 3), update `PINECONE_INDEX`, and restart the app |
| `GitHub could not find owner/repo` | Check the repo name and that your token has access to it |
| "No indexed content was found for this repo" | Index the repo first and wait for the run to finish |
