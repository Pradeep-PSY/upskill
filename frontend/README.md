# Upskill frontend

## Setup

From this directory, install dependencies and create the local environment file:

```bash
npm install
cp .env.example .env.local
```

Set `NEXT_PUBLIC_API_URL` in `.env.local` if the backend is not running at `http://localhost:8000`.
Start the backend separately; the frontend reads live data from its API.

## Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Check and build

```bash
npm run lint
npm run build
```
