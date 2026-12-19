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
    await page.goto(`${server.resolvedUrls.local[0]}signin`);
    await page.evaluate(async () => {
        const { useAuthStore } = await import('/src/features/auth/store/useAuthStore.ts');
        const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
        const { useFriendStore } = await import('/src/features/friends/store/useFriendStore.ts');
        const { useSocketStore } = await import('/src/app/store/useSocketStore.ts');
        const { friendService } = await import('/src/features/friends/services/friendService.ts');
        useSocketStore.setState({ connectSocket: () => {} });
        useAuthStore.setState({ user: { _id: 'self', displayName: 'Minh Tuấn', username: 'minhtuan' }, accessToken: 'fixture' });
        useChatStore.setState({ activeConversationId: null, conversations: [], convoLoading: false, fetchConversations: async () => {} });
        useFriendStore.setState({ friends: [], sentList: [], receivedList: [], getFriendList: async () => {}, getAllFriendRequest: async () => {},
            addFriend: async (id, message) => {
                await new Promise(resolve => setTimeout(resolve, 80));
                if (message === 'Thử lỗi') throw new Error('Lỗi mẫu');
                window.__sentFriendRequest = { id, message };
                useFriendStore.setState({ sentList: [{ _id: 'request', to: { _id: id } }] });
            },
        });
        friendService.searchPeople = async (query) => {
            await new Promise(resolve => setTimeout(resolve, 80));
            return query === 'khongco' ? [] : [{ _id: 'other', displayName: 'Ngọc Anh — Nhóm thiết kế giao diện', username: 'ngocanh' }];
        };
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    const screenshotDir = process.env.FRIEND_DIALOG_SCREENSHOT_DIR;
    if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
    const capture = async name => {
        if (!screenshotDir) return;
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(screenshotDir, `${name}.png`), animations: 'disabled' });
    };
    const focused = id => page.waitForFunction(value => document.activeElement?.id === value, id, { timeout: 3000 });
    const trap = async dialog => {
        for (const key of ['Tab', 'Shift+Tab']) {
            for (let i = 0; i < 8; i++) {
                await page.keyboard.press(key);
                await page.waitForFunction(() => document.querySelector('[data-slot=dialog-content]')?.contains(document.activeElement), null, { timeout: 1000 });
                assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
            }
        }
    };
    for (const [width, height] of [[1280, 800], [768, 800], [390, 620]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(async () => { (await import('/src/features/friends/store/useFriendStore.ts')).useFriendStore.setState({ sentList: [] }); });
        const trigger = page.getByRole('button', { name: 'Thêm bạn bè', exact: true });
        await trigger.focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'Tìm bạn', exact: true });
        await dialog.waitFor();
        await focused('friend-search');
        const search = dialog.getByRole('searchbox');
        await search.fill('Ngọc Anh');
        await page.keyboard.press('Enter');
        const befriend = dialog.getByRole('button', { name: /Kết bạn với Ngọc Anh/ });
        await befriend.waitFor();
        await focused('friend-search');
        await capture(`friend-results-${width}`);
        await befriend.focus();
        await page.keyboard.press('Enter');
        await focused('friend-request-message');
        await dialog.getByRole('button', { name: 'Quay lại', exact: true }).focus();
        await page.keyboard.press('Enter');
        await focused('friend-search');
        await befriend.focus();
        await page.keyboard.press('Enter');
        await focused('friend-request-message');
        const message = dialog.getByRole('textbox', { name: /Lời nhắn/ });
        await message.fill('Thử lỗi');
        await dialog.getByRole('button', { name: 'Gửi lời mời', exact: true }).focus();
        await page.keyboard.press('Enter');
        await dialog.getByRole('alert').waitFor();
        await focused('friend-request-message');
        assert.equal(await message.inputValue(), 'Thử lỗi');
        await capture(`friend-error-${width}`);
        await message.fill('Chào bạn, mình muốn kết bạn để trao đổi về dự án!');
        if (width === 390) {
            await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(true); });
            await capture('friend-message-dark-390');
            await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(false); });
        }
        const bounds = await dialog.boundingBox();
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height);
        assert.equal(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), true);
        await trap(dialog);
        await dialog.getByRole('button', { name: 'Gửi lời mời', exact: true }).focus();
        await page.keyboard.press('Enter');
        await focused('friend-search');
        assert.equal(await page.evaluate(() => window.__sentFriendRequest.message), 'Chào bạn, mình muốn kết bạn để trao đổi về dự án!');
        await dialog.getByText('Đã gửi lời mời', { exact: true }).waitFor();
        await search.fill('khongco');
        await dialog.getByRole('button', { name: 'Tìm', exact: true }).focus();
        await page.keyboard.press('Enter');
        await dialog.getByRole('status').filter({ hasText: 'Không tìm thấy' }).waitFor();
        await focused('friend-search');
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
    }
    console.log('PASS: dialog kết bạn 1280/768/390px; tìm kiếm, chọn, quay lại, lỗi/thử lại, gửi, Tab/Shift+Tab, Escape và focus.');
} finally {
    await browser?.close();
    await server.close();
}
