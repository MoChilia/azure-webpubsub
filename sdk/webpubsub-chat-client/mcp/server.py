"""
MCP Server for Azure Web PubSub Chat REST API (v2026-02-01).

Read-only tools for an AI assistant to inspect a live chat system:
  - User profiles
  - Room information & membership
  - Conversation details
  - Message history with pagination
  - Role queries
  - Chat overview (room + members + recent messages in one call)

This server intentionally exposes only read operations to follow the
principle of least privilege.
"""

import json
import os
import time
import urllib.parse

import httpx
import jwt
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("chat-rest-api")

# ---------------------------------------------------------------------------
# Configuration – read from environment
# ---------------------------------------------------------------------------
# CHAT_API_BASE_URL:     e.g. "http://localhost:8080" (no trailing slash)
# CHAT_API_HUB:          default hub name (can be overridden per-call)
# CHAT_API_SIGNING_KEY:  signing key (must match Auth:JWT:IssuerSigningKey)
# CHAT_API_VERSION:      defaults to "2026-02-01"

_BASE_URL = os.environ.get("CHAT_API_BASE_URL", "http://localhost:8080")
_DEFAULT_HUB = os.environ.get("CHAT_API_HUB", "chat")
_SIGNING_KEY = os.environ.get(
    "CHAT_API_SIGNING_KEY",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ABCDEFGH",
)
_API_VERSION = os.environ.get("CHAT_API_VERSION", "2026-02-01")


def _base_path(hub: str) -> str:
    return f"{_BASE_URL}/api/hubs/{urllib.parse.quote(hub, safe='')}/chat"


def _generate_access_token(audience: str) -> str:
    """Generate a JWT signed with the local access key (HS256)."""
    now = int(time.time())
    payload = {
        "iss": "https://webpubsub.azure.com",
        "aud": audience,
        "iat": now,
        "nbf": now,
        "exp": now + 300,  # 5 minutes
    }
    return jwt.encode(payload, _SIGNING_KEY, algorithm="HS256")


def _headers(url: str) -> dict[str, str]:
    token = _generate_access_token(audience=url)
    return {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {token}",
    }


def _params() -> dict[str, str]:
    return {"api-version": _API_VERSION}


async def _get(url: str, extra_params: dict | None = None) -> httpx.Response:
    """Perform an authenticated GET request."""
    params = _params()
    if extra_params:
        params.update(extra_params)
    async with httpx.AsyncClient() as client:
        return await client.get(url, headers=_headers(url), params=params)


async def _post(url: str, extra_params: dict | None = None) -> httpx.Response:
    """Perform an authenticated POST request."""
    params = _params()
    if extra_params:
        params.update(extra_params)
    async with httpx.AsyncClient() as client:
        return await client.post(url, headers=_headers(url), params=params)


def _format_response(resp: httpx.Response) -> str:
    """Return a human-readable JSON string from an HTTP response."""
    try:
        body = resp.json()
    except Exception:
        body = resp.text
    return json.dumps(
        {"status": resp.status_code, "body": body},
        indent=2,
        default=str,
    )


# ---------------------------------------------------------------------------
# Tools
# ---------------------------------------------------------------------------


@mcp.tool()
async def get_user(user_id: str, hub: str | None = None) -> str:
    """Get a chat user's profile (id, nickname, role) by user ID.

    Args:
        user_id: The ID of the user to retrieve.
        hub: Hub name (uses default hub if omitted).
    """
    hub = hub or _DEFAULT_HUB
    url = f"{_base_path(hub)}/users/{urllib.parse.quote(user_id, safe='')}"
    resp = await _get(url)
    return _format_response(resp)


@mcp.tool()
async def get_room(room_id: str, hub: str | None = None) -> str:
    """Get chat room information (id, title, defaultConversation) by room ID.

    Args:
        room_id: The ID of the room to retrieve.
        hub: Hub name (uses default hub if omitted).
    """
    hub = hub or _DEFAULT_HUB
    url = f"{_base_path(hub)}/rooms/{urllib.parse.quote(room_id, safe='')}"
    resp = await _get(url)
    return _format_response(resp)


@mcp.tool()
async def get_room_members(room_id: str, hub: str | None = None) -> str:
    """Get the list of members (userId, role) in a chat room.

    Args:
        room_id: The ID of the room whose members to retrieve.
        hub: Hub name (uses default hub if omitted).
    """
    hub = hub or _DEFAULT_HUB
    url = f"{_base_path(hub)}/rooms/{urllib.parse.quote(room_id, safe='')}/members"
    resp = await _get(url)
    return _format_response(resp)


@mcp.tool()
async def get_conversation(conversation_id: str, hub: str | None = None) -> str:
    """Get chat conversation metadata (conversationId, parentRoom) by conversation ID.

    Args:
        conversation_id: The ID of the conversation to retrieve.
        hub: Hub name (uses default hub if omitted).
    """
    hub = hub or _DEFAULT_HUB
    url = f"{_base_path(hub)}/conversations/{urllib.parse.quote(conversation_id, safe='')}"
    resp = await _get(url)
    return _format_response(resp)


@mcp.tool()
async def query_messages(
    conversation_id: str,
    hub: str | None = None,
    last_message_id: str | None = None,
    first_message_id: str | None = None,
    max_count: int | None = None,
) -> str:
    """Query messages in a chat conversation. Returns messages with sender, content, and timestamps.

    Use lastMessageId / firstMessageId for forward / backward pagination.

    Args:
        conversation_id: The conversation (usually the room's defaultConversation) to query.
        hub: Hub name (uses default hub if omitted).
        last_message_id: Return messages newer than this message ID (forward pagination).
        first_message_id: Return messages older than this message ID (backward pagination).
        max_count: Maximum number of messages to return.
    """
    hub = hub or _DEFAULT_HUB
    url = (
        f"{_base_path(hub)}/conversations/"
        f"{urllib.parse.quote(conversation_id, safe='')}/messages/:query"
    )
    extra: dict[str, str] = {}
    if last_message_id is not None:
        extra["lastMessageId"] = last_message_id
    if first_message_id is not None:
        extra["firstMessageId"] = first_message_id
    if max_count is not None:
        extra["maxCount"] = str(max_count)
    resp = await _post(url, extra)
    return _format_response(resp)


@mcp.tool()
async def get_chat_overview(room_id: str, hub: str | None = None, max_messages: int = 20) -> str:
    """Get a comprehensive overview of a chat room in a single call.

    Returns room info, member list, and recent messages combined into one response.
    This is the best starting tool when you want to understand what's happening in a room.

    Args:
        room_id: The room ID to inspect.
        hub: Hub name (uses default hub if omitted).
        max_messages: Maximum number of recent messages to include (default 20).
    """
    hub = hub or _DEFAULT_HUB
    base = _base_path(hub)
    room_id_encoded = urllib.parse.quote(room_id, safe='')

    async with httpx.AsyncClient() as client:
        # Fetch room info
        room_url = f"{base}/rooms/{room_id_encoded}"
        room_resp = await client.get(room_url, headers=_headers(room_url), params=_params())
        if room_resp.status_code != 200:
            return _format_response(room_resp)

        room_data = room_resp.json()

        # Fetch members
        members_url = f"{base}/rooms/{room_id_encoded}/members"
        members_resp = await client.get(members_url, headers=_headers(members_url), params=_params())
        members_data = members_resp.json() if members_resp.status_code == 200 else []

        # Fetch recent messages using the room's default conversation
        conversation_id = room_data.get("defaultConversation", "")
        messages_data: list = []
        if conversation_id:
            conv_encoded = urllib.parse.quote(conversation_id, safe='')
            msg_url = f"{base}/conversations/{conv_encoded}/messages/:query"
            msg_params = _params()
            msg_params["maxCount"] = str(max_messages)
            msg_resp = await client.post(msg_url, headers=_headers(msg_url), params=msg_params)
            if msg_resp.status_code == 200:
                msg_body = msg_resp.json()
                messages_data = msg_body.get("messages", [])

    overview = {
        "room": room_data,
        "members": members_data,
        "recentMessages": messages_data,
    }
    return json.dumps({"status": 200, "body": overview}, indent=2, default=str)


# ---------------------------------------------------------------------------
# Role queries
# ---------------------------------------------------------------------------


@mcp.tool()
async def query_roles(
    hub: str | None = None,
    continuation_token: str | None = None,
    max_count: int | None = None,
) -> str:
    """List all roles defined in the hub, with optional pagination.

    Args:
        hub: Hub name (uses default hub if omitted).
        continuation_token: Token for fetching the next page of results.
        max_count: Maximum number of roles to return.
    """
    hub = hub or _DEFAULT_HUB
    url = f"{_base_path(hub)}/roles"
    extra: dict[str, str] = {}
    if continuation_token is not None:
        extra["continuationToken"] = continuation_token
    if max_count is not None:
        extra["maxCount"] = str(max_count)
    resp = await _get(url, extra)
    return _format_response(resp)


@mcp.tool()
async def get_role(role: str, hub: str | None = None) -> str:
    """Get details of a specific role (name and permissions).

    Args:
        role: The role name to look up.
        hub: Hub name (uses default hub if omitted).
    """
    hub = hub or _DEFAULT_HUB
    url = f"{_base_path(hub)}/roles/{urllib.parse.quote(role, safe='')}"
    resp = await _get(url)
    return _format_response(resp)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    mcp.run(transport="stdio")
