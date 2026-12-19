const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { bar, card } = require('./feed.cjs')

async function testExtension() {
    const path = process.cwd()
    const context = await chromium.launchPersistentContext('', {
        channel: 'chromium', headless: true,
        args: ['--disable-extensions-except=' + path, '--load-extension=' + path]
    })
    context.setDefaultTimeout(5000)
    try {
        const errors = []
        context.on('weberror', error => errors.push(error.error().message))
        const popup = await context.newPage()
        await popup.setViewportSize({ width: 344, height: 380 })
        await popup.goto('chrome://extensions')
        const item = popup.locator('extensions-item').filter({ hasText: 'YouTube Hider' })
        const id = await item.getAttribute('id')
        await popup.goto('chrome-extension://' + id + '/settings.html')
        await popup.waitForSelector('#threshold:enabled')
        assert.equal(await popup.inputValue('#threshold'), '10')
        assert.equal(await popup.isChecked('#filterToggle'), false)
        await popup.press('#threshold', 'ArrowRight')
        await popup.waitForSelector('text=Настройки сохранены')
        assert.equal(await popup.evaluate(() => document.activeElement.id), 'threshold')
        await popup.press('#threshold', 'ArrowRight')
        await popup.waitForFunction(async () => (await chrome.storage.sync.get('progressPercentage')).progressPercentage === 12)
        await popup.reload()
        await popup.waitForSelector('#threshold:enabled')
        assert.equal(await popup.inputValue('#threshold'), '12')
        assert.ok(await popup.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
            document.documentElement.scrollHeight <= innerHeight))
        await popup.setViewportSize({ width: 320, height: 450 })
        assert.ok(await popup.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await popup.evaluate(() => chrome.storage.sync.remove('progressPercentage'))
        await popup.evaluate(() => chrome.storage.sync.set({ viewPercentage: 50, filterEnabled: true }))
        await popup.waitForFunction(() => document.querySelector('#threshold').value === '50')
        const page = await context.newPage()
        // Fulfill the matching URL locally. No account, external requests or extra host access.
        await page.route('**/*', route => route.fulfill({
            contentType: 'text/html',
            body: `<style>ytd-compact-video-renderer{display:block}</style>
                ${card('50%', 1)}${card('49.9%', 2)}${card('80px', 3)}
                <ytd-compact-video-renderer id="late">Late</ytd-compact-video-renderer>
                <ytd-rich-item-renderer style="display:none" id="site">${bar('90%')}</ytd-rich-item-renderer>
                <ytd-rich-item-renderer id="player"><video></video>${bar('95%')}</ytd-rich-item-renderer>
                <div id="other">${bar('99%')}</div>`
        }))
        await page.goto('https://www.youtube.com/')
        const state = (id, hidden) => page.waitForFunction(([id, hidden]) =>
            document.getElementById(id)?.hasAttribute('data-yt-hider-hidden') === hidden, [id, hidden])
        const display = selector => page.locator(selector).evaluate(node => getComputedStyle(node).display)
        await state('v1', true)
        assert.equal(await display('#v1'), 'none')
        for (const id of ['v2', 'v3', 'player', 'late', 'other']) await state(id, false)
        await page.locator('#late').evaluate((node, html) => node.insertAdjacentHTML('beforeend', html), bar('50%'))
        await state('late', true)
        await page.locator('#late div').evaluate(node => node.remove())
        await state('late', false)
        await page.locator('#v1 a').evaluate(node => node.href = '/watch?v=1&t=20')
        await page.evaluate(() => document.dispatchEvent(new Event('yt-navigate-finish')))
        assert.equal(await display('#v1'), 'none', 'playback time does not change the video')
        await page.locator('#v1 a').evaluate(node => node.href = '/watch?v=new')
        await state('v1', false)
        await page.locator('#v1 div').evaluate(node => node.style.width = '60%')
        await state('v1', true)
        await page.locator('#v1').evaluate((node, html) => node.outerHTML = html, '<section>' + card('51%', 4) + '</section>')
        await state('v4', true)
        await page.evaluate(() => {
            document.getElementById('v4').lastElementChild.style.width = '49.9%'
            document.dispatchEvent(new Event('yt-navigate-finish'))
        })
        await state('v4', false)
        await page.locator('#v4 div').evaluate(node => node.style.width = '50%')
        await state('v4', true)
        await popup.click('#filterToggle')
        await state('v4', false)
        assert.equal(await display('#v4'), 'grid')
        assert.equal(await display('#site'), 'none')
        await popup.click('#filterToggle')
        await state('v4', true)
        await popup.press('#threshold', 'End')
        await state('v4', false)
        await popup.press('#threshold', 'Home')
        await state('v2', true)
        await popup.click('#reset')
        await state('v2', false)
        assert.equal(await popup.inputValue('#threshold'), '10')
        await popup.click('#filterToggle')
        await state('v2', true)
        await popup.reload()
        await popup.waitForSelector('#threshold:enabled')
        assert.equal(await popup.isChecked('#filterToggle'), true)
        assert.equal(await popup.inputValue('#threshold'), '10')
        if (process.env.SCREENSHOTS) {
            await popup.setViewportSize({ width: 344, height: 360 })
            await popup.locator('body').screenshot({ path: process.env.SCREENSHOTS + '/popup.png' })
        }
        assert.deepEqual(errors, [])
        console.log('Unpacked extension passed on a local feed in Chromium')
    } finally {
        await context.close()
    }
}
testExtension()
