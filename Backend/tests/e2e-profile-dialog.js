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
        const { useSocketStore } = await import('/src/app/store/useSocketStore.ts');
        useSocketStore.setState({ connectSocket: () => {} });
        useAuthStore.setState({ user: { _id: 'self', displayName: 'Minh Tuấn', username: 'minhtuan', email: 'minhtuan@example.com', phone: '0901234567', bio: 'Mình đang cùng nhóm hoàn thiện giao diện và trải nghiệm sử dụng JoyChat. Kiểm tra bàn phím, chế độ sáng/tối và các kích thước màn hình.' }, accessToken: 'fixture' });
        useChatStore.setState({ activeConversationId: null, conversations: [], convoLoading: false, fetchConversations: async () => {} });
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    const screenshotDir = process.env.PROFILE_DIALOG_SCREENSHOT_DIR;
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
    for (const [width, height] of [[1280, 800], [768, 800], [390, 620]]) {
        await page.setViewportSize({ width, height });
        const trigger = page.getByRole('button', { name: /Minh Tuấn.*minhtuan/ });
        await trigger.focus();
        await page.keyboard.press('Enter');
        await page.getByRole('menuitem', { name: 'Tài khoản', exact: true }).focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'Tài khoản', exact: true });
        await dialog.waitFor();
        const personal = dialog.getByRole('tab', { name: 'Hồ sơ', exact: true });
        const preferences = dialog.getByRole('tab', { name: 'Giao diện', exact: true });
        await focusIs(personal);
        assert.equal(await dialog.getByRole('tablist', { name: 'Thông tin tài khoản', exact: true }).count(), 1);
        await capture(`profile-personal-${width}`);
        await page.keyboard.press('ArrowRight');
        await focusIs(preferences);
        await page.keyboard.press('Enter');
        assert.equal(await preferences.getAttribute('aria-selected'), 'true');
        const themeSwitch = dialog.getByRole('switch', { name: 'Chế độ tối', exact: true });
        await themeSwitch.focus();
        await page.keyboard.press('Space');
        await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
        assert.equal(await themeSwitch.getAttribute('aria-checked'), 'true');
        await capture(`profile-preferences-dark-${width}`);
        await page.keyboard.press('Space');
        await page.waitForFunction(() => !document.documentElement.classList.contains('dark'));
        await preferences.focus();
        await page.keyboard.press('ArrowLeft');
        await focusIs(personal);
        await page.keyboard.press('Enter');
        assert.equal(await personal.getAttribute('aria-selected'), 'true');
        const content = dialog.getByRole('region', { name: 'Nội dung tài khoản', exact: true });
        await content.focus();
        const before = await content.evaluate(el => el.scrollTop);
        await page.keyboard.press('End');
        await page.waitForFunction(() => {
            const el = document.querySelector('[aria-label="Nội dung tài khoản"]');
            return el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
        });
        assert.ok(await content.evaluate((el, previous) => el.scrollTop >= previous, before));
        await capture(`profile-form-bottom-${width}`);
        for (const key of ['Tab', 'Shift+Tab']) {
            for (let i = 0; i < 15; i++) {
                await page.keyboard.press(key);
                await page.waitForFunction(() => document.querySelector('[data-slot=dialog-content]')?.contains(document.activeElement), null, { timeout: 1500 });
            }
        }
        const bounds = await dialog.boundingBox();
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height);
        assert.equal(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), true);
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await focusIs(trigger);
        await page.keyboard.press('Enter');
        await page.getByRole('menuitem', { name: 'Tài khoản', exact: true }).focus();
        await page.keyboard.press('Enter');
        await dialog.waitFor();
        await focusIs(personal);
        await dialog.getByRole('button', { name: 'Đóng', exact: true }).focus();
        await page.keyboard.press('Enter');
        await dialog.waitFor({ state: 'hidden' });
        await focusIs(trigger);
    }
    console.log('PASS: dialog tài khoản 1280/768/390px; menu, focus mở/đóng, tab bằng mũi tên và Enter, đổi theme bằng Space, cuộn bàn phím, Tab/Shift+Tab, Escape.');
} finally {
    await browser?.close();
    await server.close();
}
