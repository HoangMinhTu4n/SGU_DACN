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
        const { useFriendStore } = await import('/src/features/friends/store/useFriendStore.ts');
        const { useSocketStore } = await import('/src/app/store/useSocketStore.ts');
        const { chatService } = await import('/src/features/chat/services/chatService.ts');
        const { friendService } = await import('/src/features/friends/services/friendService.ts');
        useSocketStore.setState({ connectSocket: () => {} });
        const user = { _id: 'self', displayName: 'Minh Tuấn', username: 'minhtuan' };
        const contact = { _id: 'other', displayName: 'Ngọc Anh', username: 'ngocanh', email: 'ngocanh@example.com', bio: 'Cùng nhóm hoàn thiện giao diện và trải nghiệm JoyChat.' };
        window.__contact = contact;
        window.__actionFixtures = [
            { _id: 'direct', type: 'private', participants: [{ user }, { user: contact }], unreadCount: {} },
            { _id: 'group', type: 'group', group: { name: 'Nhóm thiết kế' }, participants: [{ user }], unreadCount: {} },
        ];
        useAuthStore.setState({ user, accessToken: 'fixture' });
        useFriendStore.setState({ friends: [contact], sentList: [], receivedList: [], blockedUsers: [], blockedByUsers: [], loading: false,
            getFriendList: async () => {}, getAllFriendRequest: async () => {}, getBlockedList: async () => {},
        });
        useChatStore.setState({ activeConversationId: 'direct', conversations: window.__actionFixtures, convoLoading: false, fetchConversations: async () => {}, markAsSeen: async () => {},
            messages: { direct: { items: [], hasMore: false }, group: { items: [], hasMore: false } },
        });
        window.__actionRequests = [];
        window.__pendingAction = null;
        const request = (action, id) => new Promise((resolve, reject) => {
            window.__actionRequests.push({ action, id });
            window.__pendingAction = { resolve, reject };
        });
        friendService.removeFriend = id => request('remove', id);
        friendService.blockUser = id => request('block', id);
        chatService.leaveGroup = id => request('leave', id);
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    const screenshotDir = process.env.CONFIRM_ACTION_SCREENSHOT_DIR;
    if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
    const capture = async name => {
        if (!screenshotDir) return;
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(screenshotDir, `${name}.png`), animations: 'disabled' });
    };
    const settle = failed => page.evaluate(failed => {
        const request = window.__pendingAction;
        window.__pendingAction = null;
        if (failed) request.reject(new Error('Lỗi mạng giả lập'));
        else request.resolve({});
    }, failed);
    const openConfirm = async (action, buttonName) => {
        if (action === 'leave') {
            await page.getByRole('button', { name: 'Tùy chọn nhóm', exact: true }).focus();
            await page.keyboard.press('Enter');
            await page.getByRole('menuitem', { name: 'Rời nhóm', exact: true }).focus();
        } else {
            await page.getByRole('dialog', { name: 'Hồ sơ người dùng', exact: true }).getByRole('button', { name: buttonName, exact: true }).focus();
        }
        await page.keyboard.press('Enter');
    };
    for (const [width, height] of [[1280, 800], [768, 800], [390, 620]]) {
        await page.setViewportSize({ width, height });
        for (const [action, buttonName, title] of [['remove', 'Hủy kết bạn', 'Hủy kết bạn'], ['block', 'Chặn', 'Chặn người dùng'], ['leave', 'Rời nhóm', 'Rời nhóm']]) {
            await page.evaluate(async action => {
                const { useFriendStore } = await import('/src/features/friends/store/useFriendStore.ts');
                const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
                useFriendStore.setState({ friends: [window.__contact], blockedUsers: [], loading: false });
                useChatStore.setState({ conversations: window.__actionFixtures, activeConversationId: action === 'leave' ? 'group' : 'direct', loading: false });
            }, action);
            const profile = page.getByRole('dialog', { name: 'Hồ sơ người dùng', exact: true });
            if (action !== 'leave') {
                await page.locator('main header').getByRole('button', { name: /Ngọc Anh/ }).focus();
                await page.keyboard.press('Enter');
                await profile.waitFor();
            }
            await openConfirm(action, buttonName);
            const dialog = page.getByRole('dialog', { name: title, exact: true });
            await dialog.waitFor();
            const before = await page.evaluate(() => window.__actionRequests.length);
            await dialog.getByRole('button', { name: buttonName, exact: true }).focus();
            await page.keyboard.press('Enter');
            await dialog.getByRole('status').waitFor();
            assert.equal(await dialog.getByRole('button', { name: 'Hủy', exact: true }).isDisabled(), true);
            assert.equal(await dialog.getByRole('button', { name: buttonName, exact: true }).isDisabled(), true);
            await page.keyboard.press('Enter');
            await page.keyboard.press('Escape');
            await page.mouse.click(2, 2);
            assert.equal(await dialog.isVisible(), true);
            assert.equal(await page.evaluate(() => window.__actionRequests.length), before + 1);
            await capture(`confirm-${action}-pending-${width}`);
            await settle(true);
            await dialog.getByRole('alert').waitFor();
            assert.equal(await dialog.getByRole('button', { name: buttonName, exact: true }).isEnabled(), true);
            assert.equal(await page.evaluate(async action => {
                const { useFriendStore } = await import('/src/features/friends/store/useFriendStore.ts');
                const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
                if (action === 'leave') return useChatStore.getState().conversations.some(c => c._id === 'group');
                return useFriendStore.getState().friends.some(f => f._id === 'other') && !useFriendStore.getState().blockedUsers.includes('other');
            }, action), true, 'Lỗi không được sửa dữ liệu local như đã thành công');
            await capture(`confirm-${action}-error-${width}`);
            if (width === 390 && action === 'block') {
                await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(true); });
                await capture('confirm-block-error-dark-390');
                await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(false); });
            }
            const bounds = await dialog.boundingBox();
            assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height);
            assert.equal(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), true);
            await dialog.getByRole('button', { name: 'Hủy', exact: true }).focus();
            await page.keyboard.press('Enter');
            await dialog.waitFor({ state: 'hidden' });
            await openConfirm(action, buttonName);
            await dialog.waitFor();
            assert.equal(await dialog.getByRole('alert').count(), 0);
            await dialog.getByRole('button', { name: buttonName, exact: true }).focus();
            await page.keyboard.press('Enter');
            await dialog.getByRole('status').waitFor();
            await settle(false);
            await dialog.waitFor({ state: 'hidden' });
            assert.equal(await page.evaluate(async action => {
                const { useFriendStore } = await import('/src/features/friends/store/useFriendStore.ts');
                const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
                if (action === 'leave') return !useChatStore.getState().conversations.some(c => c._id === 'group');
                if (action === 'remove') return !useFriendStore.getState().friends.some(f => f._id === 'other');
                return useFriendStore.getState().blockedUsers.includes('other');
            }, action), true);
            assert.equal(await page.evaluate(() => window.__actionRequests.length), before + 2);
            if (action === 'leave') {
                await page.waitForFunction(() => document.activeElement?.id === 'conversation-list', null, { timeout: 3000 });
            } else {
                await profile.getByRole('button', { name: 'Đóng', exact: true }).focus();
                await page.keyboard.press('Enter');
                await profile.waitFor({ state: 'hidden' });
            }
        }
    }
    console.log('PASS: rời nhóm/hủy kết bạn/chặn 1280/768/390px; chờ, lỗi giữ dữ liệu và dialog, hủy/mở lại, thử lại thành công, chặn gửi trùng và focus rời nhóm.');
} finally {
    await browser?.close();
    await server.close();
}
