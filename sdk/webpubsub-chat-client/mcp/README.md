# Chat Local MCP Server

A local MCP (Model Context Protocol) server that enables AI agents to query a live Azure Web PubSub chat system, including users, rooms, members, and message history.

## Overview

This project contains:

- **`server.py`** — The MCP server exposing read-only chat tools
- **`chat-simulation/`** — A Node.js demo that creates a sample chat room with multiple participants

```
mcp/
├── server.py              # MCP server
├── requirements.txt       # Python dependencies
├── README.md
└── chat-simulation/
    ├── server.js          # Negotiate server
    └── client.js          # Chat simulation client
```

## MCP Tools

| Tool | Description |
|------|-------------|
| `get_user(userId)` | Get a user's profile |
| `get_room(roomId)` | Get room info |
| `get_room_members(roomId)` | List members in a room |
| `get_conversation(conversationId)` | Get conversation metadata |
| `query_messages(conversationId)` | Query messages with pagination |
| `get_chat_overview(roomId)` | Room + members + recent messages in one call |
| `query_roles()` | List all roles defined in the hub |
| `get_role(role)` | Get a role's permissions |

## Quick Start

### Prerequisites

- Azure Web PubSub resource with Chat feature enabled and persistent storage
- Node.js 18+ and Python 3.10+
- The Web PubSub service runtime running locally on port 8080

### 1. Install dependencies

```bash
# MCP server (Python)
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r mcp/requirements.txt

# Chat simulation (Node.js)
cd chat-simulation
yarn install
```

### 2. Start the negotiate server

```bash
cd mcp/chat-simulation
node server.js "<your-webpubsub-connection-string>"
```

### 3. Run the chat simulation

```bash
cd mcp/chat-simulation
node client.js
```

This creates a "Project Planning" room with Alice, Bob, and Mike exchanging messages. At the end it prints the room ID and conversation ID for MCP queries.

### 4. Start the MCP server in VS Code

Add the following to your `.vscode/mcp.json` (create the file if it doesn't exist):

```json
{
  "servers": {
    "chat-mcp-server": {
      "type": "stdio",
      "command": "${workspaceFolder}/.venv/Scripts/python.exe",
      "args": [
        "${workspaceFolder}/sdk/webpubsub-chat-client/mcp/server.py"
      ],
      "env": {
        "PYTHONDONTWRITEBYTECODE": "1",
        "CHAT_API_BASE_URL": "http://localhost:8080",
        "CHAT_API_HUB": "chat",
        "CHAT_API_SIGNING_KEY": "<your-signing-key>",
        "CHAT_API_VERSION": "2026-02-01"
      }
    }
  }
}
```

VS Code will automatically detect the configuration and show it in the MCP panel. Click **Start** next to the `chat-mcp-server` entry to launch the server, or it will start on demand when Copilot invokes one of its tools.

### 5. Query via GitHub Copilot

Open Copilot Chat in VS Code and ask questions like:

- *"What's happening in the Project Planning room?"* — triggers `get_chat_overview`
- *"Who are the members of room `<roomId>`?"* — triggers `get_room_members`
- *"Show me the message history"* — triggers `query_messages`
- *"Get Alice's profile"* — triggers `get_user`

Use the following system prompt for best results:

> You are an AI assistant in the room `<roomId>`, aiming to provide information about this chat group.

## Configuration

The MCP server reads configuration from environment variables (set these in `.vscode/mcp.json`):

| Variable | Default | Description |
|----------|---------|-------------|
| `CHAT_API_BASE_URL` | `http://localhost:8080` | Service runtime base URL |
| `CHAT_API_HUB` | `chat` | Default hub name |
| `CHAT_API_SIGNING_KEY` | `ABCDEFGH...` | JWT signing key (must match service `Auth:JWT:IssuerSigningKey`) |
| `CHAT_API_VERSION` | `2026-02-01` | API version |
