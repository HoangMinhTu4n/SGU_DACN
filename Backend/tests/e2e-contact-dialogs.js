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
        useSocketStore.setState({ connectSocket: () => {} });
        const user = { _id: 'self', displayName: 'Minh Tuấn', username: 'minhtuan' };
        const contact = { _id: 'other', displayName: 'Ngọc Anh', username: 'ngocanh', email: 'ngocanh@example.com', phone: '0901234567', bio: 'Cùng nhóm hoàn thiện giao diện JoyChat. Trao đổi ý tưởng, thiết kế và kiểm tra trải nghiệm sử dụng.' };
        window.__contact = contact;
        window.__removeCalls = 0;
        useAuthStore.setState({ user, accessToken: 'fixture' });
        useFriendStore.setState({ friends: [contact], sentList: [], receivedList: [], blockedUsers: [], blockedByUsers: [], loading: false,
            getFriendList: async () => {}, getAllFriendRequest: async () => {}, getBlockedList: async () => {},
            removeFriend: async () => { window.__removeCalls++; useFriendStore.setState({ friends: [] }); },
        });
        useChatStore.setState({ activeConversationId: 'direct', convoLoading: false, fetchConversations: async () => {}, markAsSeen: async () => {},
            conversations: [{ _id: 'direct', type: 'private', participants: [{ user }, { user: contact }], unreadCount: {} }],
            messages: { direct: { items: [{ _id: 'msg', senderId: 'other', conversationId: 'direct', content: 'Chào Tuấn, mình cùng kiểm tra dialog hồ sơ nhé!', type: 'text', isOwn: false, createdAt: new Date().toISOString() }], hasMore: false } },
        });
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    const screenshotDir = process.env.CONTACT_DIALOG_SCREENSHOT_DIR;
    if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
    const capture = async name => {
        if (!screenshotDir) return;
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(screenshotDir, `${name}.png`), animations: 'disabled' });
    };
    const focusIs = async locator => {
        await locator.evaluate(el => new Promise((resolve, reject) => {
            const deadline = performance.now() + 2000;
            const check = () => {
                if (el === document.activeElement) resolve();
                else if (performance.now() > deadline) reject(new Error(`Focus thực tế: ${document.activeElement?.outerHTML}`));
                else requestAnimationFrame(check);
            };
            check();
        }));
    };
    const trap = async dialog => {
        for (const key of ['Tab', 'Shift+Tab']) {
            for (let i = 0; i < 8; i++) {
                await page.keyboard.press(key);
                await page.waitForFunction(() => {
                    const dialogs = [...document.querySelectorAll('[data-slot=dialog-content][data-open]')];
                    return dialogs.at(-1)?.contains(document.activeElement);
                }, null, { timeout: 1500 });
                assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
            }
        }
    };
    for (const [width, height] of [[1280, 800], [768, 800], [390, 620]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(async () => { (await import('/src/features/friends/store/useFriendStore.ts')).useFriendStore.setState({ friends: [window.__contact] }); });
        const opener = page.locator('main header').getByRole('button', { name: /Ngọc Anh/ });
        await opener.focus();
        await page.keyboard.press('Enter');
        const profile = page.getByRole('dialog', { name: 'Hồ sơ người dùng', exact: true });
        await profile.waitFor();
        await focusIs(profile.getByRole('heading', { name: 'Hồ sơ người dùng', exact: true }));
        await capture(`contact-profile-${width}`);
        for (const [action, title] of [['Hủy kết bạn', 'Hủy kết bạn'], ['Chặn', 'Chặn người dùng']]) {
            const actionButton = profile.getByRole('button', { name: action, exact: true });
            await actionButton.focus();
            await page.keyboard.press('Enter');
            const confirm = page.getByRole('dialog', { name: title, exact: true });
            await confirm.waitFor();
            await focusIs(confirm.getByRole('button', { name: 'Hủy', exact: true }));
            await trap(confirm);
            await confirm.getByRole('button', { name: 'Hủy', exact: true }).focus();
            await capture(`contact-confirm-${action === 'Chặn' ? 'block' : 'remove'}-${width}`);
            if (width === 390 && action === 'Chặn') {
                await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(true); });
                await capture('contact-confirm-block-dark-390');
                await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(false); });
            }
            const bounds = await confirm.boundingBox();
            assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height);
            assert.equal(await confirm.evaluate(el => el.scrollWidth <= el.clientWidth), true);
            await page.keyboard.press('Escape');
            await confirm.waitFor({ state: 'hidden' });
            await focusIs(actionButton);
            await page.keyboard.press('Enter');
            await confirm.waitFor();
            await confirm.getByRole('button', { name: 'Hủy', exact: true }).focus();
            await page.keyboard.press('Enter');
            await confirm.waitFor({ state: 'hidden' });
            await focusIs(actionButton);
        }
        assert.equal(await page.evaluate(() => window.__removeCalls), 0, 'Hủy/Escape không được gọi thao tác hủy kết bạn');
        await trap(profile);
        await page.keyboard.press('Escape');
        await profile.waitFor({ state: 'hidden' });
        await focusIs(opener);
        const avatar = page.getByRole('button', { name: 'Xem hồ sơ Ngọc Anh', exact: true });
        await avatar.focus();
        await page.keyboard.press('Enter');
        await profile.waitFor();
        await focusIs(profile.getByRole('heading', { name: 'Hồ sơ người dùng', exact: true }));
        await profile.getByRole('button', { name: 'Đóng', exact: true }).focus();
        await page.keyboard.press('Enter');
        await profile.waitFor({ state: 'hidden' });
        await focusIs(avatar);
    }
    // Sau thành công giả lập, nút Hủy kết bạn biến mất: focus phải có điểm dự phòng.
    const headerOpener = page.locator('main header').getByRole('button', { name: /Ngọc Anh/ });
    await headerOpener.click();
    const profileAfterSuccess = page.getByRole('dialog', { name: 'Hồ sơ người dùng', exact: true });
    await profileAfterSuccess.getByRole('button', { name: 'Hủy kết bạn', exact: true }).click();
    const removeConfirm = page.getByRole('dialog', { name: 'Hủy kết bạn', exact: true });
    await removeConfirm.getByRole('button', { name: 'Hủy kết bạn', exact: true }).click();
    await removeConfirm.waitFor({ state: 'hidden' });
    await focusIs(profileAfterSuccess.getByRole('heading', { name: 'Hồ sơ người dùng', exact: true }));
    assert.equal(await page.evaluate(() => window.__removeCalls), 1);
    await page.keyboard.press('Escape');
    await profileAfterSuccess.waitFor({ state: 'hidden' });
    await page.evaluate(async () => {
        const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
        const user = { _id: 'self', displayName: 'Minh Tuấn', username: 'minhtuan' };
        useChatStore.setState({ activeConversationId: 'group', conversations: [{ _id: 'group', type: 'group', group: { name: 'Nhóm thiết kế' }, participants: [{ user }], unreadCount: {} }], messages: { group: { items: [], hasMore: false } } });
    });
    for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 620 });
        const groupMenu = page.getByRole('button', { name: 'Tùy chọn nhóm', exact: true });
        await groupMenu.focus();
        await page.keyboard.press('Enter');
        await page.getByRole('menuitem', { name: 'Rời nhóm', exact: true }).focus();
        await page.keyboard.press('Enter');
        const leaveDialog = page.getByRole('dialog', { name: 'Rời nhóm', exact: true });
        await leaveDialog.waitFor();
        await focusIs(leaveDialog.getByRole('button', { name: 'Hủy', exact: true }));
        await capture(`confirm-leave-${width}`);
        await page.keyboard.press('Escape');
        await leaveDialog.waitFor({ state: 'hidden' });
        await focusIs(groupMenu);
    }
    console.log('PASS: hồ sơ người khác và xác nhận lồng 1280/768/390px; focus mở/đóng, Hủy, Escape từng tầng, Tab/Shift+Tab và không gọi thao tác khi hủy.');
} finally {
    await browser?.close();
    await server.close();
}
