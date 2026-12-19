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
        const { callService } = await import('/src/features/call/services/callService.ts');
        useSocketStore.setState({ connectSocket: () => {} });
        useAuthStore.setState({ user: { _id: 'self', displayName: 'Minh Tuấn', username: 'minhtuan' }, accessToken: 'fixture' });
        useChatStore.setState({ activeConversationId: null, conversations: [], convoLoading: false, fetchConversations: async () => {} });
        window.__callRequests = [];
        window.__pendingCallRequests = [];
        window.__openedCalls = [];
        for (const [method, action] of [['joinCall', 'accept'], ['rejectCall', 'reject']]) {
            callService[method] = id => new Promise((resolve, reject) => {
                window.__callRequests.push({ id, action });
                window.__pendingCallRequests.push({ id, resolve, reject });
            });
        }
        window.open = url => {
            window.__openedCalls.push(url);
            return { closed: false, focus() {}, location: { href: url } };
        };
    });
    await page.getByRole('link', { name: 'JoyChat — trang chủ' }).click();
    const screenshotDir = process.env.INCOMING_CALL_SCREENSHOT_DIR;
    if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
    const capture = async name => {
        if (!screenshotDir) return;
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: path.join(screenshotDir, `${name}.png`), animations: 'disabled' });
    };
    const showCall = async (id, type = 'video') => {
        await page.evaluate(async ({ id, type }) => {
            const { useCallStore } = await import('/src/features/call/store/useCallStore.ts');
            useCallStore.getState().setIncomingCall({ _id: id, callBy: 'other', ConversationId: 'direct', type, status: 'ringing', roomId: id,
                participants: [{ userId: { _id: 'other', displayName: 'Ngọc Anh — Nhóm thiết kế giao diện' }, status: 'ringing' }],
            });
        }, { id, type });
    };
    const settle = async (id, failed = false) => page.evaluate(({ id, failed }) => {
        const index = window.__pendingCallRequests.findIndex(request => request.id === id);
        if (index < 0) throw new Error(`Không có request đang chờ cho ${id}`);
        const [request] = window.__pendingCallRequests.splice(index, 1);
        if (failed) request.reject(new Error('Lỗi mạng giả lập'));
        else request.resolve({ call: { _id: id } });
    }, { id, failed });
    const dialog = page.getByRole('dialog', { name: 'Cuộc gọi đến', exact: true });
    const title = dialog.getByRole('heading', { name: 'Cuộc gọi đến', exact: true });
    const focusTitle = () => page.waitForFunction(() => document.querySelector('[data-slot=dialog-title]') === document.activeElement, null, { timeout: 5000 });
    const pressAction = async action => {
        await dialog.getByRole('button', { name: action, exact: true }).focus();
        await page.keyboard.press('Enter');
        await dialog.getByRole('status').waitFor();
        assert.equal(await dialog.getByRole('button', { name: 'Chấp nhận', exact: true }).isDisabled(), true);
        assert.equal(await dialog.getByRole('button', { name: 'Từ chối', exact: true }).isDisabled(), true);
        await focusTitle();
    };
    for (const [width, height] of [[1280, 800], [768, 800], [390, 620]]) {
        await page.setViewportSize({ width, height });
        const background = page.getByRole('searchbox', { name: 'Tìm hội thoại', exact: true });
        await background.focus();
        const rejectId = `reject-${width}`;
        await showCall(rejectId);
        await dialog.waitFor();
        await focusTitle();
        assert.ok(await dialog.getAttribute('aria-describedby'));
        await capture(`incoming-video-${width}`);
        for (const key of ['Tab', 'Shift+Tab']) {
            for (let i = 0; i < 5; i++) {
                await page.keyboard.press(key);
                await page.waitForFunction(() => document.querySelector('[data-slot=dialog-content]')?.contains(document.activeElement), null, { timeout: 1500 });
            }
        }
        await page.keyboard.press('Escape');
        assert.equal(await dialog.isVisible(), true);
        const before = await page.evaluate(() => window.__callRequests.length);
        await pressAction('Từ chối');
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => window.__callRequests.length), before + 1);
        await capture(`incoming-pending-${width}`);
        await settle(rejectId, true);
        await dialog.getByRole('alert').filter({ hasText: 'Chưa thể từ chối' }).waitFor();
        await focusTitle();
        assert.equal(await dialog.getByRole('button', { name: 'Từ chối', exact: true }).isEnabled(), true);
        await capture(`incoming-reject-error-${width}`);
        assert.equal(await title.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
        for (const [name, suffix] of [['Từ chối', 'reject'], ['Chấp nhận', 'accept']]) {
            await page.keyboard.press('Tab');
            const button = dialog.getByRole('button', { name, exact: true });
            assert.equal(await button.evaluate(el => el === document.activeElement && el.matches(':focus-visible')), true);
            assert.notEqual(await button.evaluate(el => getComputedStyle(el).boxShadow), 'none');
            await capture(`incoming-button-focus-${suffix}-${width}`);
        }
        await title.focus();
        if (width === 390) {
            await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(true); });
            await capture('incoming-reject-error-dark-390');
            await page.evaluate(async () => { (await import('/src/shared/store/useThemeStore.ts')).useThemeStore.getState().setTheme(false); });
        }
        const bounds = await dialog.boundingBox();
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height);
        assert.equal(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), true);
        await pressAction('Từ chối');
        await settle(rejectId);
        await dialog.waitFor({ state: 'hidden' });
        await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Tìm hội thoại', null, { timeout: 5000 });

        await background.focus();
        const acceptId = `accept-${width}`;
        await showCall(acceptId, 'audio');
        await dialog.getByText('Cuộc gọi thoại', { exact: true }).waitFor();
        await focusTitle();
        await pressAction('Chấp nhận');
        await settle(acceptId, true);
        await dialog.getByRole('alert').filter({ hasText: 'Chưa thể nhận' }).waitFor();
        await capture(`incoming-accept-error-${width}`);
        await pressAction('Chấp nhận');
        await settle(acceptId);
        await dialog.waitFor({ state: 'hidden' });
        const opened = await page.evaluate(() => window.__openedCalls.at(-1));
        assert.equal(new URL(opened).searchParams.get('callId'), acceptId);
        assert.equal(new URL(opened).searchParams.get('type'), 'audio');
        await page.evaluate(() => { window.__joychatCallWindow = null; });
    }
    for (const action of ['Chấp nhận', 'Từ chối']) {
        const oldId = `old-${action}`;
        const newId = `new-${action}`;
        await showCall(oldId);
        await pressAction(action);
        await showCall(newId, 'audio');
        await dialog.getByText('Cuộc gọi thoại', { exact: true }).waitFor();
        await focusTitle();
        const openedBefore = await page.evaluate(() => window.__openedCalls.length);
        await settle(oldId);
        assert.equal(await page.evaluate(async () => (await import('/src/features/call/store/useCallStore.ts')).useCallStore.getState().incomingCall._id), newId);
        assert.equal(await page.evaluate(() => window.__openedCalls.length), openedBefore);
        assert.equal(await dialog.getByRole('alert').count(), 0);
        assert.equal(await dialog.getByRole('button', { name: 'Từ chối', exact: true }).isEnabled(), true);
        await pressAction('Từ chối');
        await settle(newId);
        await dialog.waitFor({ state: 'hidden' });
    }
    console.log('PASS: cuộc gọi đến 1280/768/390px; focus, Tab/Shift+Tab, chờ/lỗi/thử lại nhận và từ chối, phản hồi cũ không tác động phiên mới.');
} finally {
    await browser?.close();
    await server.close();
}
