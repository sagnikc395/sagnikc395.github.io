---
title: "socrati, a Socratic tutor over your own course material"
date: 2026-06-06
venue: CS520, UMass Amherst
lead: A TypeScript app where students upload their course documents and talk to a tutor that asks guiding questions instead of answering them. Retrieval runs over the uploaded material, and anything slow, ingestion and voice, happens on a queue.
topics: [typescript, nextjs, rag, supabase, pgvector, bullmq, education, llm]
image:
subimages:
references:
  - title: socrati
    url: https://github.com/sagnikc395/socrati
    author: Sagnik Chatterjee
---

## Why I built this

A tutor that hands over the answer is a search engine with better manners. The interesting constraint is a tutor that will not do that, and that can only draw on the material the student is actually being examined on.

socrati takes uploaded course documents, makes them retrievable, and puts a Socratic system prompt in front of them. Students pick which documents a session covers, then ask questions by typing or by speaking.

## What it does

Students upload documents and watch them move through parsing, chunking, and embedding until they are ready to study. From one or more ready documents they build a session, then chat with a tutor grounded in the retrieved chunks, with Tavily web search as a fallback when the uploaded material does not cover the question. The same documents generate quiz questions and mind maps. A spoken question recorded in the browser comes back as a Socratic reply in chat, with optional playback. Sessions, messages, documents, quizzes, and document-processing state all persist.

## How it fits together

The web app owns every request and writes to Supabase. Anything slow goes onto a Redis queue and is picked up by a separate worker process, which keeps document ingestion and voice turns off the request path.

Ingestion starts with an upload that writes a `documents` row with status `pending` and enqueues a BullMQ job. The worker parses the file, splits it into chunks, embeds them with Gemini (`gemini-embedding-001`, 1536 dimensions, normalized), and saves them for retrieval. It marks the document `ready`, and the browser picks the transition up over an SSE progress stream rather than polling.

A chat turn embeds the question and matches it against the session's chunks through the `match_document_chunks` RPC. If retrieval comes back empty, the request falls back to Tavily web search. Either way the context goes into the Socratic system prompt, Groq streams the reply, and both turns are persisted.

Voice mode records in the browser with `MediaRecorder` and posts the clip to `/api/voice`. The audio lands in a private Storage bucket alongside a `voice_turns` row, and a `voice-processing` job transcribes it with Groq Whisper. The transcript then runs through the same retrieval and the same Socratic prompt as a typed question: the worker stores it as a user message, stores the reply as an assistant message, and deletes the audio. The client polls `GET /api/voice/:id` and can speak the reply with `speechSynthesis`.

Routing both input paths through one retrieval and one prompt was deliberate. A voice turn that drifted from the typed behavior would be a second tutor to maintain.

## The stack

TypeScript, React, and Next.js App Router on Turborepo, as a monorepo: `apps/web` is the application and `packages/*` holds shared UI and config. Supabase provides auth, Postgres with pgvector, and Storage, with Drizzle for the typed schema. Redis and BullMQ handle background jobs and rate limiting. Groq runs chat, quiz, mind map, and Whisper transcription; Gemini does document embeddings; Tavily covers the gaps.

The schema, RLS policies, and the `match_document_chunks` RPC live in `supabase/migrations`. `apps/web/lib` holds the pipeline itself: parsing, chunking, embedding, retrieval, prompts, queues, and the workers.

```bash
npx supabase db push   # apply the migrations
npm run dev            # Next.js on :3000 and the worker
```

Build, database, deploy, test, and eval workflows are in `BUILD.md`.

ref: [socrati](https://github.com/sagnikc395/socrati)
