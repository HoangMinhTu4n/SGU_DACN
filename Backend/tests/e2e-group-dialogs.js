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
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${server.resolvedUrls.local[0]}signin`);
    await page.evaluate(async () => {
        const { useAuthStore } = await import('/src/features/auth/store/useAuthStore.ts');
        const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
        const { useFriendStore } = await import('/src/features/friends/store/useFriendStore.ts');
        const { useSocketStore } = await import('/src/app/store/useSocketStore.ts');
        useSocketStore.setState({ connectSocket: () => {} });
        const user = { _id: 'self', displayName: 'Minh Tuấn', username: 'minhtuan' };
        const friends = Array.from({ length: 12 }, (_, i) => ({ _id: `friend${i}`, displayName: i === 0 ? 'Ngọc Anh — Nhóm thiết kế giao diện và trải nghiệm người dùng' : `Thành viên ${i + 1}`, username: `thanhvien${i + 1}` }));
        useFriendStore.setState({ friends, getFriendList: async () => {}, getAllFriendRequest: async () => {} });
        useAuthStore.setState({ user, accessToken: 'fixture' });
        useChatStore.setState({ activeConversationId: null, convoLoading: false, fetchConversations: async () => {}, markAsSeen: async () => {},
            conversations: [{ _id: 'group', type: 'group', group: { name: 'Nhóm thiết kế' }, participants: [{ user, role: 'admin' }], unreadCount: {} }],
            messages: { group: { items: [], hasMore: false } },
        });
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    const screenshotDir = process.env.GROUP_DIALOG_SCREENSHOT_DIR;
    if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
    const capture = async (name) => {
        if (!screenshotDir) return;
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(screenshotDir, `${name}.png`), animations: 'disabled' });
    };
    const assertFocus = async (id) => {
        await page.waitForFunction(expected => document.activeElement?.id === expected, id, { timeout: 3000 });
    };
    const assertTrap = async (dialog) => {
        for (let i = 0; i < 18; i++) {
            await page.keyboard.press('Tab');
            await page.waitForFunction(() => document.querySelector('[data-slot=dialog-content]')?.contains(document.activeElement), null, { timeout: 1000 });
            assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true, 'Tab phải ở trong dialog');
        }
        for (let i = 0; i < 18; i++) {
            await page.keyboard.press('Shift+Tab');
            await page.waitForFunction(() => document.querySelector('[data-slot=dialog-content]')?.contains(document.activeElement), null, { timeout: 1000 });
            assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true, 'Shift+Tab phải ở trong dialog');
        }
    };
    for (const [width, height] of [[1280, 800], [768, 800], [390, 620]]) {
        await page.setViewportSize({ width, height });
        const trigger = page.getByRole('button', { name: 'Tạo nhóm mới', exact: true });
        await trigger.focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'Tạo nhóm mới', exact: true });
        await dialog.waitFor();
        await assertFocus('group-name');
        await page.getByLabel('Tên nhóm', { exact: true }).fill('Nhóm thiết kế giao diện');
        const invite = dialog.getByLabel('Mời thành viên', { exact: true });
        await invite.fill('Ngọc Anh');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await assertFocus('invite');
        await dialog.getByRole('button', { name: /Bỏ chọn Ngọc Anh/ }).focus();
        await page.keyboard.press('Enter');
        await assertFocus('invite');
        await invite.fill('Ngọc Anh');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await assertFocus('invite');
        const bounds = await dialog.boundingBox();
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height, 'Dialog phải nằm trong viewport');
        await capture(`group-create-${width}`);
        if (width === 390) {
            await page.setViewportSize({ width, height: 480 });
            await page.waitForFunction(() => { const bounds = document.querySelector('[data-slot=dialog-content]').getBoundingClientRect(); return bounds.y >= 0 && bounds.bottom <= innerHeight; });
            const shortBounds = await dialog.boundingBox();
            assert.ok(shortBounds.y >= 0 && shortBounds.y + shortBounds.height <= 480);
            await capture('group-create-short-390');
            await page.setViewportSize({ width, height });
            await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(true); });
            await capture('group-create-dark-390');
            await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(false); });
        }
        assert.equal(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), true, 'Dialog không tràn ngang');
        await assertTrap(dialog);
        await dialog.getByRole('button', { name: /Bỏ chọn Ngọc Anh/ }).focus();
        await page.keyboard.press('Enter');
        await assertFocus('invite');
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
        await page.getByRole('button', { name: 'Nhóm thiết kế', exact: true }).click();
        const menuTrigger = page.getByRole('button', { name: 'Tùy chọn nhóm', exact: true });
        await menuTrigger.focus();
        await page.keyboard.press('Enter');
        await page.getByRole('menuitem', { name: 'Thêm thành viên', exact: true }).focus();
        await page.keyboard.press('Enter');
        const addDialog = page.getByRole('dialog', { name: 'Thêm thành viên vào nhóm', exact: true });
        await addDialog.waitFor();
        await assertFocus('invite');
        await addDialog.getByLabel('Mời thành viên', { exact: true }).fill('Ngọc Anh');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await assertFocus('invite');
        await addDialog.getByLabel('Mời thành viên', { exact: true }).fill('Ngọc Anh');
        assert.equal(await addDialog.getByRole('button', { name: /Ngọc Anh.*thanhvien1/ }).count(), 0, 'Không gợi ý lại người đã chọn');
        await addDialog.getByRole('button', { name: /Bỏ chọn Ngọc Anh/ }).focus();
        await page.keyboard.press('Enter');
        await assertFocus('invite');
        await addDialog.getByLabel('Mời thành viên', { exact: true }).fill('Ngọc Anh');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await assertFocus('invite');
        const addBounds = await addDialog.boundingBox();
        assert.ok(addBounds.y >= 0 && addBounds.y + addBounds.height <= height);
        assert.equal(await addDialog.evaluate(el => el.scrollWidth <= el.clientWidth), true);
        await capture(`group-add-${width}`);
        if (width === 390) {
            await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(true); });
            await capture('group-add-dark-390');
            await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(false); });
        }
        await assertTrap(addDialog);
        await page.keyboard.press('Escape');
        await addDialog.waitFor({ state: 'hidden' });
        assert.equal(await menuTrigger.evaluate(el => el === document.activeElement), true, 'Đóng dialog phải trả focus về nút menu nhóm');
        if (width < 1024) await page.getByRole('button', { name: 'Quay lại danh sách hội thoại' }).click();
        else await page.evaluate(async () => {
            const { useChatStore } = await import('/src/features/chat/store/useChatStore.ts');
            useChatStore.getState().setActiveConversation(null);
        });
    }
    console.log('PASS: dialog nhóm tại 1280/768/390px; chọn/bỏ chọn bằng bàn phím, focus đầu/cuối, Tab/Shift+Tab, Escape và giới hạn viewport.');
} finally {
    await browser?.close();
    await server.close();
}
