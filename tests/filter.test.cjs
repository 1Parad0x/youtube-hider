const { test } = require('node:test')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { normalize, defaults } = require('../preferences')
const { percentage, shouldHide } = require('../progress')
const { measure } = require('./feed.cjs')

test('a valid canonical threshold wins and explicit false survives', () => {
    assert.deepEqual(normalize({}), defaults)
    assert.deepEqual(normalize({ filterEnabled: false, progressPercentage: 1, viewPercentage: 12 }),
        { filterEnabled: false, progressPercentage: 1 })
    for (const invalid of [-1, 0, '10%', 1.5, 101, '', null, true]) {
        assert.equal(normalize({ progressPercentage: invalid, viewPercentage: '45' }).progressPercentage, 45)
    }
    assert.equal(normalize({ progressPercentage: 100 }).progressPercentage, 100)
})

test('only valid percentages at or above the threshold hide a card', () => {
    const active = { filterEnabled: true, progressPercentage: 10 }
    for (const n of [0, 9.9, 10, 10.1, 100]) {
        assert.equal(percentage(n + '%'), n)
        assert.equal(shouldHide(percentage(n + '%'), active), n >= 10)
    }
    for (const invalid of ['-2%', '101%', '10px', '100', '%', 'NaN%', '', '1.2.3%', null, undefined]) {
        assert.equal(percentage(invalid), null)
        assert.equal(shouldHide(percentage(invalid), active), false)
    }
    assert.equal(shouldHide(100, defaults), false)
})

test('100 updates across 1000 cards reuse the initial scan and settings', async () => {
    const browser = await chromium.launch()
    try {
        assert.deepEqual(await measure(await browser.newPage()), { scans: 1, reads: 1 })
    } finally {
        await browser.close()
    }
})

test('popup reports read and write errors without showing unsaved settings', async () => {
    const browser = await chromium.launch()
    try {
        const page = await browser.newPage()
        page.on("pageerror", e => console.error(e.message))
        page.setDefaultTimeout(3000)
        await page.addInitScript(() => {
            window.chrome ??= {}
            chrome.storage = {
                onChanged: { addListener() {} },
                sync: {
                    async get() {
                        if (location.hash) throw Error()
                        return { viewPercentage: 25 }
                    },
                    async set() { throw Error() }
                }
            }
        })
        const file = require('node:url').pathToFileURL(process.cwd() + '/settings.html').href
        await page.goto(file)
        await page.click('#filterToggle')
        await page.waitForSelector('text=Не удалось сохранить')
        assert.equal(await page.isChecked('#filterToggle'), false)
        assert.equal(await page.inputValue('#threshold'), '25')
        await page.goto(file + '#fail')
        await page.reload()
        await page.waitForSelector('text=Не удалось прочитать')
        assert.equal(await page.isDisabled('#filterToggle'), true)
    } finally {
        await browser.close()
    }
})
