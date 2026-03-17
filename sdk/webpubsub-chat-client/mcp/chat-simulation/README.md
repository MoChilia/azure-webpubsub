# Chat Simulation

A demo that simulates a multi-user chat scenario using the Web PubSub Chat SDK. It populates a room with realistic conversation data that can then be queried via the [MCP server](../README.md).

## Prerequisites

- **Node.js 18+**
- An Azure Web PubSub resource with:
  - Persistent Storage configured (Storage Account with Table enabled)
  - A `chat` hub with Chat feature enabled, using the Persistent Storage above
- The Web PubSub service runtime running

## Quick Start

### 1. Install dependencies

```bash
yarn install
```

### 2. Start the negotiate server

The negotiate server issues client access tokens on behalf of each chat participant.

```bash
node server.js "<your-webpubsub-connection-string>"
```

Or use an environment variable:

```bash
set WebPubSubConnectionString=<your-connection-string>
node server.js
```

The server starts on port 3000 by default (override with the `PORT` environment variable).

### 3. Run the chat simulation

In a new terminal:

```bash
node client.js
```

When the script finishes, it prints the room ID and conversation ID needed for MCP queries.

## What the Simulation Does

1. **Logs in three users** — Alice, Bob, and Mike (demonstrates two ways to create a `ChatClient`)
2. **Alice creates a "Project Planning" room** and invites Bob
3. **Alice and Bob exchange messages** about Q3 roadmap planning
4. **Alice adds Mike mid-conversation** — Mike joins and continues the discussion
5. **Prints a summary** with IDs you can paste into MCP tool calls or Copilot Chat prompts
6. **Lists full message history** from the room before exiting

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `SERVER_URL` | `http://localhost:3000` | Negotiate server URL (used by `client.js`) |
| `WebPubSubConnectionString` | — | Azure Web PubSub connection string (used by `server.js`) |
| `PORT` | `3000` | Port for the negotiate server |
