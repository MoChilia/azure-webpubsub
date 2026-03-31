import { ChatClient } from '@azure/web-pubsub-chat-client';

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';

const getClientAccessUrl = (userId) =>
    fetch(`${SERVER_URL}/negotiate?userId=${userId}`).then(r => r.json()).then(d => d.url);

function logError(err) {
    if (err.name === 'InvocationError' && err.errorDetail) {
        // Server-side InvocationError with errorDetail
        console.log(`Caught InvocationError — code: "${err.errorDetail.name}", message: "${err.errorDetail.message}"`);
    } else {
        console.log(`Caught error: ${err.name}: ${err.message}`);
    }
}

async function main() {
    const url1 = await getClientAccessUrl('alice');
    const url2 = await getClientAccessUrl('bob');
    const alice = await new ChatClient(url1).login();
    const bob = await new ChatClient(url2).login();

    console.log(`Alice logged in as: ${alice.userId}`);
    console.log(`Bob logged in as: ${bob.userId}`);

    // --- Test 1: UserAlreadyInRoom ---
    console.log('\n--- Test: UserAlreadyInRoom ---');
    const room = await alice.createRoom('Error Test Room', [bob.userId]);
    console.log(`Room created: ${room.roomId}`);
    try {
        await alice.addUserToRoom(room.roomId, bob.userId);
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // --- Test 2: NoPermissionInRoom ---
    console.log('\n--- Test: NoPermissionInRoom ---');
    const url3 = await getClientAccessUrl('charlie');
    const charlie = await new ChatClient(url3).login();
    console.log(`Charlie logged in as: ${charlie.userId}`);
    try {
        // Charlie is not a member of the room, so he should not be able to add users
        await charlie.addUserToRoom(room.roomId, 'dave');
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // --- Test 3: Send to a room the user has been removed from (client-side Error) ---
    console.log('\n--- Test: Send after removal from room ---');
    await alice.removeUserFromRoom(room.roomId, bob.userId);
    console.log('Bob removed from room by Alice');
    // Wait briefly for the RoomLeft notification to arrive and clear Bob's cache
    await new Promise(resolve => setTimeout(resolve, 500));
    try {
        await bob.sendToRoom(room.roomId, 'This should fail');
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // --- Test 4: Operate before login (LoginRequired) ---
    console.log('\n--- Test: LoginRequired ---');
    const url4 = await getClientAccessUrl('dave');
    const dave = new ChatClient(url4);
    try {
        await dave.createRoom('Should Fail', []);
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // --- Test 5: DuplicatedLogin ---
    console.log('\n--- Test: DuplicatedLogin ---');
    try {
        await alice.login();
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // --- Test 6: UserNotInRoom ---
    console.log('\n--- Test: UserNotInRoom ---');
    try {
        await alice.removeUserFromRoom(room.roomId, 'nobody');
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // --- Test 7: RoomAlreadyExists ---
    // NOTE: The server currently does not enforce duplicate roomId checks,
    // so this test may not trigger a RoomAlreadyExists error yet.
    console.log('\n--- Test: RoomAlreadyExists ---');
    const fixedRoom = await alice.createRoom('Fixed ID Room', [], 'my-fixed-room');
    console.log(`Room created: ${fixedRoom.roomId}`);
    try {
        // Add a different member so the member lists don't match
        await alice.createRoom('Duplicate Room', ['bob'], 'my-fixed-room');
    } catch (err) {
        logError(err); // Now triggers RoomAlreadyExists
    }

    // --- Test 8: UserNotFound ---
    console.log('\n--- Test: UserNotFound ---');
    try {
        await alice.getUserInfo('nonexistent-user');
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // --- Test 9: MessageContentTooLarge ---
    console.log('\n--- Test: MessageContentTooLarge ---');
    try {
        await alice.sendToRoom(room.roomId, 'x'.repeat(1_000_000));
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // --- Test 10: InvalidUserId ---
    console.log('\n--- Test: InvalidUserId ---');
    try {
        await alice.addUserToRoom(room.roomId, '');
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

     // --- Test 11: InvalidRoomId ---
    console.log('\n--- Test: InvalidRoomId ---');
    try {
        await alice.addUserToRoom('', 'bob');
        console.log('ERROR: expected an error but none was thrown');
    } catch (err) {
        logError(err);
    }

    // Cleanup
    console.log('\n--- Cleanup ---');
    [alice, bob, charlie].forEach(client => client.stop());
}

main().catch(console.error);
