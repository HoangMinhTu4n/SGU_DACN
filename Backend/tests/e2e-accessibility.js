import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from '../../Frontend/node_modules/vite/dist/node/index.js';

const server = await createServer({ root: fileURLToPath(new URL('../../Frontend', import.meta.url)), server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
    await server.listen();
    const url = server.resolvedUrls.local[0];
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`${url}signin`);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.locator('#signin-username-error').waitFor();
    assert.equal(await page.locator('#username').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('#password').getAttribute('aria-describedby'), 'signin-password-error');
    await page.evaluate(async () => {
        const { useAuthStore } = await import('/src/features/auth/store/useAuthStore.ts');
        const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
        const user = { _id: 'self', displayName: 'Người thử', username: 'tester' };
        useAuthStore.setState({ user, accessToken: 'fixture' });
        useChatStore.setState({
            activeConversationId: null, convoLoading: false,
            fetchConversations: async () => {}, markAsSeen: async () => {},
            fetchMessages: async () => { window.__olderMessagesRequested = true; },
            conversations: [{ _id: 'group', type: 'group', group: { name: 'Nhóm kiểm thử' }, participants: [{ user }], unreadCount: {} }],
            messages: { group: { items: [{ _id: 'm1', senderId: 'self', conversationId: 'group', content: 'Xin chào', type: 'text', isOwn: true, createdAt: new Date().toISOString() }], hasMore: true } },
        });
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    const conversation = page.getByRole('button', { name: 'Nhóm kiểm thử', exact: true });
    await conversation.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'chat-content');
    const history = page.getByRole('region', { name: 'Lịch sử tin nhắn' });
    assert.equal(await history.getAttribute('tabindex'), '0');
    await history.focus();
    assert.equal(await history.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
    await page.getByRole('button', { name: 'Tải tin nhắn cũ hơn' }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.__olderMessagesRequested), true);
    await page.getByRole('button', { name: 'Quay lại danh sách hội thoại' }).click();
    await page.waitForFunction(() => document.activeElement?.id === 'conversation-list');
    await page.keyboard.press('Shift+Tab');
    assert.match(await page.locator(':focus').innerText(), /Chuyển đến/);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'conversation-list');
    for (const width of [390, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }
    console.log('PASS: sign-in errors, keyboard selection, mobile focus return, skip link, history focus, older messages control, viewport overflow (390/768/1280).');
} finally {
    await browser?.close();
    await server.close();
}
