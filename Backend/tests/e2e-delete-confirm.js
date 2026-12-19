import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { createServer } from '../../Frontend/node_modules/vite/dist/node/index.js';

const server = await createServer({ root: fileURLToPath(new URL('../../Frontend', import.meta.url)), server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
    await server.listen();
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(`${server.resolvedUrls.local[0]}signin`);
    await page.evaluate(async () => {
        const { useAuthStore } = await import('/src/features/auth/store/useAuthStore.ts');
        const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
        const { useSocketStore } = await import('/src/app/store/useSocketStore.ts');
        const { chatService } = await import('/src/features/chat/services/chatService.ts');
        useSocketStore.setState({ connectSocket: () => {} });
        const user = { _id: 'self', displayName: 'Minh Tuấn', username: 'minhtuan' };
        const other = { _id: 'other', displayName: 'Ngọc Anh', username: 'ngocanh' };
        useAuthStore.setState({ user, accessToken: 'fixture' });
        window.__deleteFixtures = [
            { _id: 'private', type: 'private', participants: [{ user }, { user: other }], unreadCount: {} },
            { _id: 'group', type: 'group', group: { name: 'Nhóm thiết kế' }, participants: [{ user }], unreadCount: {} },
        ];
        useChatStore.setState({ activeConversationId: null, conversations: window.__deleteFixtures, convoLoading: false, fetchConversations: async () => {} });
        window.__deleteRequests = [];
        window.__deletePending = null;
        chatService.deleteConversation = id => new Promise((resolve, reject) => {
            window.__deleteRequests.push(id);
            window.__deletePending = { resolve, reject };
        });
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    const screenshotDir = process.env.DELETE_CONFIRM_SCREENSHOT_DIR;
    if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
    const capture = async name => {
        if (!screenshotDir) return;
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(screenshotDir, `${name}.png`), animations: 'disabled' });
    };
    const settle = failed => page.evaluate(failed => {
        const request = window.__deletePending;
        window.__deletePending = null;
        if (failed) request.reject(new Error('Lỗi mạng giả lập'));
        else request.resolve();
    }, failed);
    const openConfirm = async name => {
        await page.getByRole('button', { name: `Tùy chọn hội thoại ${name}`, exact: true }).focus();
        await page.keyboard.press('Enter');
        await page.getByRole('menuitem', { name: 'Xóa khỏi danh sách của tôi', exact: true }).focus();
        await page.keyboard.press('Enter');
        await page.getByRole('dialog', { name: 'Xóa cuộc trò chuyện', exact: true }).waitFor();
    };
    for (const [width, height] of [[1280, 800], [768, 800], [390, 620]]) {
        await page.setViewportSize({ width, height });
        for (const [id, name] of [['private', 'Ngọc Anh'], ['group', 'Nhóm thiết kế']]) {
            // Chờ thông báo của ca trước tự ẩn để ảnh chỉ phản ánh ca hiện tại.
            await page.locator('[data-sonner-toast]').last().waitFor({ state: 'hidden', timeout: 10000 });
            await page.evaluate(async () => {
                const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
                useChatStore.setState({ conversations: window.__deleteFixtures, loading: false });
            });
            await openConfirm(name);
            const dialog = page.getByRole('dialog', { name: 'Xóa cuộc trò chuyện', exact: true });
            const before = await page.evaluate(() => window.__deleteRequests.length);
            await dialog.getByRole('button', { name: 'Xóa', exact: true }).focus();
            await page.keyboard.press('Enter');
            await dialog.getByRole('status').filter({ hasText: 'Đang xử lý' }).waitFor();
            assert.equal(await dialog.getByRole('button', { name: 'Xóa', exact: true }).isDisabled(), true);
            assert.equal(await dialog.getByRole('button', { name: 'Hủy', exact: true }).isDisabled(), true);
            assert.equal(await dialog.getByRole('button', { name: 'Đóng', exact: true }).count(), 0);
            await page.keyboard.press('Enter');
            await page.keyboard.press('Escape');
            await page.mouse.click(2, 2);
            assert.equal(await dialog.isVisible(), true);
            assert.equal(await page.evaluate(() => window.__deleteRequests.length), before + 1);
            await capture(`delete-pending-${id}-${width}`);
            await settle(true);
            await dialog.getByRole('alert').waitFor();
            assert.equal(await page.evaluate(async id => (await import('/src/features/chat/store/useChatStore.ts')).useChatStore.getState().conversations.some(conversation => conversation._id === id), id), true);
            assert.equal(await dialog.getByRole('button', { name: 'Xóa', exact: true }).isEnabled(), true);
            await capture(`delete-error-${id}-${width}`);
            if (id === 'group' && width === 390) {
                await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(true); });
                await capture('delete-error-dark-390');
                await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(false); });
            }
            const bounds = await dialog.boundingBox();
            assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height);
            assert.equal(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), true);
            await dialog.getByRole('button', { name: 'Hủy', exact: true }).focus();
            await page.keyboard.press('Enter');
            await dialog.waitFor({ state: 'hidden' });
            await page.waitForFunction(id => document.activeElement?.id === `conversation-options-${id}`, id, { timeout: 3000 });
            await openConfirm(name);
            assert.equal(await dialog.getByRole('alert').count(), 0, 'Mở lại không được giữ lỗi cũ');
            await dialog.getByRole('button', { name: 'Xóa', exact: true }).focus();
            await page.keyboard.press('Enter');
            await dialog.getByRole('status').waitFor();
            await settle(false);
            await dialog.waitFor({ state: 'hidden' });
            await page.waitForFunction(() => document.activeElement?.id === 'conversation-list', null, { timeout: 3000 });
            assert.equal(await page.evaluate(async id => (await import('/src/features/chat/store/useChatStore.ts')).useChatStore.getState().conversations.some(conversation => conversation._id === id), id), false);
            assert.equal(await page.evaluate(() => window.__deleteRequests.length), before + 2);
        }
    }
    console.log('PASS: xác nhận xóa hội thoại riêng/nhóm 1280/768/390px; chờ, chặn gửi trùng/đóng, lỗi giữ hội thoại, hủy/mở lại, thử lại thành công.');
} finally {
    await browser?.close();
    await server.close();
}
