import { ChatClient } from '@azure/web-pubsub-chat-client';
import { WebPubSubClient } from '@azure/web-pubsub-client';

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';

const getClientAccessUrl = (userId) => 
    fetch(`${SERVER_URL}/negotiate?userId=${userId}`).then(r => r.json()).then(d => d.url);

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function setupListeners(client) {
    client.addListenerForNewRoom((room) => {
        console.log(`  [event] ${client.userId} joined room "${room.title}" (${room.roomId})`);
    });
    client.addListenerForNewMessage((notification) => {
        const msg = notification.message;
        console.log(`  [event] ${client.userId} received: <${msg.createdBy}> ${msg.content.text}`);
    });
    client.addListenerForMemberJoined((info) => {
        console.log(`  [event] ${client.userId} saw ${info.userId} join room ${info.roomId}`);
    });
    client.addListenerForMemberLeft((info) => {
        console.log(`  [event] ${client.userId} saw ${info.userId} leave room ${info.roomId}`);
    });
    client.addListenerForRoomLeft((info) => {
        console.log(`  [event] ${client.userId} left room ${info.roomId}`);
    });
    client.onStopped(() => console.log(`  [lifecycle] ${client.userId} stopped`));
    client.onDisconnected(() => console.log(`  [lifecycle] ${client.userId} disconnected`));
}

async function main() {
    console.log('=== Chat Demo: Project Planning Group ===\n');

    // --- Login all participants ---
    console.log('--- Logging in users ---');

    const url1 = await getClientAccessUrl('alice');
    const url2 = await getClientAccessUrl('bob');
    const url3 = await getClientAccessUrl('mike');
    const alice = await new ChatClient(url1).login();
    const bob = await new ChatClient(url2).login();
    const mike = await new ChatClient(url3).login();

    console.log(`  Alice logged in (userId: ${alice.userId})`);
    console.log(`  Bob   logged in (userId: ${bob.userId})`);
    console.log(`  Mike  logged in (userId: ${mike.userId})`);

    setupListeners(alice);
    setupListeners(bob);
    setupListeners(mike);

    // --- Create a project planning room ---
    console.log('\n--- Alice creates "Project Planning" room with Bob ---');
    const room = await alice.createRoom('Project Planning', [bob.userId]);
    console.log(`  Room created!`);
    console.log(`    roomId:              ${room.roomId}`);
    console.log(`    defaultConversation: ${room.defaultConversationId}`);

    // --- Multi-person conversation ---
    console.log('\n--- Conversation begins ---');

    await alice.sendToRoom(room.roomId, 'Hey team! Let\'s plan the Q3 roadmap.');
    await delay(100);
    await bob.sendToRoom(room.roomId, 'Sounds good! I think we should focus on the chat feature first.');
    await delay(100);
    await alice.sendToRoom(room.roomId, 'Agreed. We need the MCP integration done by end of month.');
    await delay(100);
    await bob.sendToRoom(room.roomId, 'I can take the backend API work. Who handles the client SDK?');
    await delay(100);

    // Alice adds Mike mid-conversation
    console.log('\n--- Alice adds Mike to the room ---');
    await alice.addUserToRoom(room.roomId, mike.userId);
    await delay(200);

    await alice.sendToRoom(room.roomId, 'Mike just joined! Mike, can you handle the client SDK?');
    await delay(100);
    await mike.sendToRoom(room.roomId, 'Sure thing! I\'ll start with the JS client.');
    await delay(100);
    await bob.sendToRoom(room.roomId, 'Great. Let\'s sync again on Friday.');
    await delay(100);
    await mike.sendToRoom(room.roomId, 'Works for me. I\'ll have a draft PR by then.');
    await delay(100);
    await alice.sendToRoom(room.roomId, 'Perfect. Let\'s do it!');

    // --- Print summary for MCP queries ---
    console.log('\n\n========================================');
    console.log('  CHAT DEMO COMPLETE - IDs FOR MCP QUERIES');
    console.log('========================================');
    console.log(`  Hub:            chat`);
    console.log(`  Room ID:        ${room.roomId}`);
    console.log(`  Conversation:   ${room.defaultConversationId}`);
    console.log(`  Users:          alice, bob, mike`);
    console.log('========================================');
    console.log('\nYou can now use the MCP tools in Copilot Chat:');
    console.log(`  - get_chat_overview("${room.roomId}")`);
    console.log(`  - get_room("${room.roomId}")`);
    console.log(`  - get_room_members("${room.roomId}")`);
    console.log(`  - get_user("alice")`);
    console.log(`  - query_messages("${room.defaultConversationId}")`);
    console.log('========================================\n');

    // --- Message history ---
    console.log('--- Message History ---');
    const history = await alice.listRoomMessage(room.roomId, null, null);
    for (const msg of history.messages) {
        console.log(`  [${msg.createdBy}] [${msg.createdAt}] ${msg.content.text}`);
    }

    // Let events propagate before stopping
    await delay(500);

    // Cleanup
    console.log('\n--- Stopping clients ---');
    [alice, bob, mike].forEach(client => client.stop());
}

main().catch(console.error);
