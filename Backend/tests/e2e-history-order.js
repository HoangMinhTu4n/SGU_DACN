import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from '../../Frontend/node_modules/vite/dist/node/index.js';

const server = await createServer({ root: fileURLToPath(new URL('../../Frontend', import.meta.url)), server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
    await server.listen();
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 844 } });
    await page.goto(`${server.resolvedUrls.local[0]}signin`);
    await page.evaluate(async () => {
        const { useAuthStore } = await import('/src/features/auth/store/useAuthStore.ts');
        const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
        const { useFriendStore } = await import('/src/features/friends/store/useFriendStore.ts');
        const user = { _id: 'self', displayName: 'Minh Tuấn', username: 'tester' };
        const other = { _id: 'other', displayName: 'Ngọc Anh', username: 'other' };
        const make = n => ({ _id: `m${n}`, senderId: n % 3 ? 'other' : 'self', conversationId: 'history', content: `Tin ${String(n).padStart(2, '0')} — Kiểm tra thứ tự đọc lịch sử`, type: 'text', isOwn: n % 3 === 0, createdAt: new Date(2026, 11, 19, 9, n).toISOString() });
        window.historyFixture = { make, store: useChatStore };
        useAuthStore.setState({ user, accessToken: 'fixture' });
        useFriendStore.setState({ friends: [other], getFriendList: async () => {}, getBlockedList: async () => {} });
        useChatStore.setState({
            activeConversationId: null, convoLoading: false,
            fetchConversations: async () => {}, markAsSeen: async () => {},
            fetchMessages: async () => {
                const state = useChatStore.getState();
                if (!state.messages.history.hasMore) return;
                await new Promise(resolve => setTimeout(resolve, 50));
                useChatStore.setState({ messages: { history: { items: [...Array.from({ length: 10 }, (_, i) => make(i + 1)), ...state.messages.history.items], hasMore: false, nextCursor: null } } });
            },
            conversations: [{ _id: 'history', type: 'private', participants: [{ user }, { user: other }], seenby: [], unreadCount: {}, lastMessage: { _id: 'm30', content: make(30).content } }],
            messages: { history: { items: Array.from({ length: 20 }, (_, i) => make(i + 11)), hasMore: true, nextCursor: 'older' } },
        });
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    await page.getByRole('button', { name: 'Ngọc Anh', exact: true }).click();
    const history = page.getByRole('region', { name: 'Lịch sử tin nhắn' });
    const numbers = () => history.locator('p').allTextContents().then(texts => texts.filter(t => /^Tin \d/.test(t)).map(t => Number(t.slice(4, 6))));
    await history.getByText('Tin 30 — Kiểm tra thứ tự đọc lịch sử', { exact: true }).waitFor();
    assert.deepEqual(await numbers(), Array.from({ length: 20 }, (_, i) => i + 11), 'DOM phải đọc từ cũ đến mới');
    const aria = await history.ariaSnapshot();
    assert.ok(aria.indexOf('Tin 11') < aria.indexOf('Tin 30'), 'Cây accessibility phải có cùng thứ tự');
    assert.equal(await history.locator('time').count(), 1, 'Chỉ tin cuối có mốc giờ trong chuỗi liên tiếp');
    assert.equal(await history.getByText('Đã gửi', { exact: true }).count(), 1, 'Biên nhận vẫn thuộc tin cuối của mình');
    const bottom = () => history.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop);
    assert.ok(await bottom() < 3, 'Mở hội thoại ở tin mới nhất');
    await history.evaluate(el => { el.scrollTop -= 200; el.dispatchEvent(new Event('scroll')); });
    const anchor = history.getByText('Tin 26 — Kiểm tra thứ tự đọc lịch sử', { exact: true });
    const before = (await anchor.boundingBox()).y;
    await page.evaluate(async () => {
        const { store, make } = window.historyFixture;
        const bucket = store.getState().messages.history;
        store.setState({ messages: { history: { ...bucket, items: [...bucket.items, make(31)] } } });
    });
    await history.getByText('Tin 31 — Kiểm tra thứ tự đọc lịch sử', { exact: true }).waitFor();
    assert.ok(Math.abs((await anchor.boundingBox()).y - before) < 3, 'Tin mới không kéo người đang đọc về đáy');
    // Đặt vị trí giữa lịch sử rồi tải thêm bằng bàn phím, không để focus tự cuộn nút.
    await page.getByRole('button', { name: 'Tải tin nhắn cũ hơn' }).evaluate(el => el.focus({ preventScroll: true }));
    const beforePrepend = (await anchor.boundingBox()).y;
    await page.keyboard.press('Enter');
    await history.getByText('Tin 01 — Kiểm tra thứ tự đọc lịch sử', { exact: true }).waitFor();
    assert.deepEqual(await numbers(), Array.from({ length: 31 }, (_, i) => i + 1));
    assert.ok(Math.abs((await anchor.boundingBox()).y - beforePrepend) < 3, 'Tải trang cũ giữ vị trí đang đọc');
    await history.evaluate(el => { el.scrollTop = el.scrollHeight; el.dispatchEvent(new Event('scroll')); });
    await page.evaluate(() => {
        const { store, make } = window.historyFixture;
        const bucket = store.getState().messages.history;
        store.setState({ messages: { history: { ...bucket, items: [...bucket.items, make(32)] } } });
    });
    await history.getByText('Tin 32 — Kiểm tra thứ tự đọc lịch sử', { exact: true }).waitFor();
    assert.ok(await bottom() < 3, 'Đang ở đáy thì theo tin mới');
    const screenshots = process.env.A11Y_01_SCREENSHOT_DIR;
    if (screenshots) await mkdir(screenshots, { recursive: true });
    for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await history.evaluate(el => { el.scrollTop = el.scrollHeight; });
        const positions = await history.locator('p').evaluateAll(els => els.filter(el => /^Tin \d/.test(el.textContent)).map(el => el.getBoundingClientRect().top));
        assert.ok(positions.every((y, i) => !i || y > positions[i - 1]), 'Thứ tự nhìn thấy phải khớp DOM');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (screenshots) await page.screenshot({ path: path.join(screenshots, `history-${width}.png`), animations: 'disabled' });
    }
    if (screenshots) await writeFile(path.join(screenshots, 'history-aria.yml'), await history.ariaSnapshot());
    // Mở lại lịch sử có phân trang, rồi cuộn lên đầu để kiểm tra tải tự động.
    await page.evaluate(() => window.historyFixture.store.setState({ activeConversationId: null }));
    await history.waitFor({ state: 'detached' });
    await page.evaluate(() => {
        const { store, make } = window.historyFixture;
        store.setState({ activeConversationId: 'history', messages: { history: { items: Array.from({ length: 20 }, (_, i) => make(i + 11)), hasMore: true, nextCursor: 'older' } } });
    });
    await history.waitFor();
    assert.ok(await bottom() < 3, 'Mở lại hội thoại vẫn ở đáy');
    await history.evaluate(el => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); });
    await history.getByText('Tin 01 — Kiểm tra thứ tự đọc lịch sử', { exact: true }).waitFor();
    assert.deepEqual(await numbers(), Array.from({ length: 30 }, (_, i) => i + 1), 'Cuộn đầu tải trang cũ đúng thứ tự');
    console.log('PASS A11Y-01: DOM/accessibility/visual cũ → mới; mở ở đáy; tin mới và tải trang cũ giữ vị trí; desktop/mobile. Dữ liệu store mẫu, không thay thế screen reader thật.');
} finally {
    await browser?.close();
    await server.close();
}
