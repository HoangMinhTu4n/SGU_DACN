import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createServer } from '../../Frontend/node_modules/vite/dist/node/index.js';

const root = fileURLToPath(new URL('../../Frontend', import.meta.url));
const freePort = () => new Promise(resolve => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); });
});
const backendPort = await freePort(), frontendPort = await freePort();
const api = `http://127.0.0.1:${backendPort}`, frontend = `http://127.0.0.1:${frontendPort}`;
Object.assign(process.env, { NODE_ENV: 'development', REDIS_URL: '', MONGODB_TRANSACTIONS: 'false', ACCESS_TOKEN_SECRET: crypto.randomBytes(32).toString('hex'), CLIENT_URL: frontend, VITE_API_URL: `${api}/api`, VITE_SOCKET_URL: api });
let mongod, backend, vite, browser;
try {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri('net_01'));
    const { configureApp } = await import('../src/app.js');
    const socket = await import('../src/socket/index.js');
    const User = (await import('../src/models/User.js')).default;
    const Friend = (await import('../src/models/Friend.js')).default;
    const Conversation = (await import('../src/models/Conversation.js')).default;
    const Participant = (await import('../src/models/Participant.js')).default;
    const Message = (await import('../src/models/Message.js')).default;
    const { hashPassword } = await import('../src/utils/hash.js');
    configureApp(); backend = socket.server;
    await new Promise(resolve => backend.listen(backendPort, '127.0.0.1', resolve));
    const password = crypto.randomBytes(16).toString('hex');
    const hashedPassword = await hashPassword(password);
    const alice = await User.create({ username: 'net_alice', email: 'alice@net.local', displayName: 'Minh Tuấn', hashedPassword });
    const bob = await User.create({ username: 'net_bob', email: 'bob@net.local', displayName: 'Ngọc Anh', hashedPassword });
    const pair = [String(alice._id), String(bob._id)].sort();
    await Friend.create({ userA: pair[0], userB: pair[1] });
    const conversation = await Conversation.create({ type: 'private', key: pair.join(':'), lastMessageAt: new Date() });
    await Participant.insertMany([alice, bob].map(user => ({ user: user._id, conversation: conversation._id })));
    vite = await createServer({ root, server: { host: '127.0.0.1', port: frontendPort, strictPort: true } });
    await vite.listen();
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 844 } });
    const login = await context.request.post(`${api}/api/auth/sign-in`, { data: { username: 'net_alice', password } });
    assert.equal(login.status(), 200);
    const page = await context.newPage(); page.setDefaultTimeout(12000);
    await page.goto(frontend);
    await page.getByRole('button', { name: 'Ngọc Anh', exact: true }).click();
    const input = page.getByRole('textbox', { name: 'Soạn tin nhắn', exact: true });
    await input.waitFor();
    await page.waitForFunction(async () => Boolean((await import('/src/app/store/useSocketStore.ts')).useSocketStore.getState().socket?.connected));
    await input.fill('Tin nhắn trước khi mất mạng'); await input.press('Enter');
    await page.locator('#scrollableDiv').getByText('Tin nhắn trước khi mất mạng', { exact: true }).waitFor();

    await context.setOffline(true);
    const text = 'Mạng đã có lại, tin nhắn này hiện ngay mà không cần tải lại trang.';
    await input.fill(text); await input.press('Enter');
    await page.getByRole('alert').filter({ hasText: 'Không gửi được tin nhắn' }).waitFor();
    assert.equal(await input.inputValue(), text);
    const screenshots = process.env.NET_01_SCREENSHOT_DIR;
    if (screenshots) {
        await mkdir(screenshots, { recursive: true });
        await page.screenshot({ path: path.join(screenshots, 'offline-draft.png'), animations: 'disabled' });
    }
    await context.setOffline(false);
    assert.equal((await context.request.get(`${api}/health`)).status(), 200);
    // Trì hoãn socket để tái hiện chắc chắn cửa sổ HTTP đã có mạng nhưng chưa nhận echo.
    await page.evaluate(async () => (await import('/src/app/store/useSocketStore.ts')).useSocketStore.getState().socket?.disconnect());
    const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === '/api/messages/private' && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
    assert.equal((await responsePromise).status(), 201);
    const message = page.locator('#scrollableDiv').getByText(text, { exact: true });
    await message.waitFor({ timeout: 3000 });
    assert.equal(await message.count(), 1);
    assert.equal(await input.inputValue(), '');
    assert.equal(await Message.countDocuments({ conversationId: conversation._id, content: text }), 1);
    if (screenshots) {
        for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: 844 });
            await page.screenshot({ path: path.join(screenshots, `ack-no-reload-${width}.png`), animations: 'disabled' });
        }
    }
    await page.evaluate(async () => (await import('/src/app/store/useSocketStore.ts')).useSocketStore.getState().socket?.connect());
    await page.waitForFunction(async () => Boolean((await import('/src/app/store/useSocketStore.ts')).useSocketStore.getState().socket?.connected));
    assert.equal(await message.count(), 1);
    await input.fill('Tin tiếp theo khi socket đã kết nối lại'); await input.press('Enter');
    const live = page.locator('#scrollableDiv').getByText('Tin tiếp theo khi socket đã kết nối lại', { exact: true });
    await live.waitFor();
    assert.equal(await live.count(), 1);
    await page.reload(); await input.waitFor();
    await page.locator('#scrollableDiv').getByText(text, { exact: true }).waitFor();
    assert.equal(await page.locator('#scrollableDiv').getByText(text, { exact: true }).count(), 1);
    console.log('PASS NET-01: offline giữ bản nháp; online HTTP 201 hiện đúng một tin trước khi socket kết nối lại, không reload; sau nối lại và reload vẫn không trùng.');
} finally {
    await browser?.close().catch(() => {});
    await vite?.close();
    if (backend) await new Promise(resolve => backend.close(resolve));
    await mongoose.disconnect().catch(() => {});
    await mongod?.stop();
}
