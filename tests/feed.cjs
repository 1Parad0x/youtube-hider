const path = require('node:path')
const { chromium } = require('playwright')

const bar = width => `<div class="ytd-thumbnail-overlay-resume-playback-renderer" style="width:${width}"></div>`
const card = (width, id) => `<ytd-rich-item-renderer style="display:grid" id="v${id}">
  <a id="thumbnail" href="/watch?v=${id}"></a>${bar(width)}
</ytd-rich-item-renderer>`

async function measure(page, dir = process.cwd()) {
    dir = path.resolve(dir)
    page.on("pageerror", e => console.error(e.message))
    await page.setContent(Array.from({ length: 1000 }, (_, i) => card('20%', i)).join(''))
    await page.evaluate(() => {
        window.counts = { scans: 0, reads: 0 }
        for (const root of [document, document.body, document.documentElement]) {
            const query = root.querySelectorAll.bind(root)
            root.querySelectorAll = selector => {
                if (selector.includes('rich-item-renderer')) counts.scans++
                return query(selector)
            }
        }
        // Keep the original callback implementation and the promise API comparable.
        window.chrome ??= {}
        window.chrome.storage = {
            sync: {
                get(keys, callback) {
                    counts.reads++
                    const values = { filterEnabled: true, progressPercentage: 10 }
                    callback?.(values)
                    return Promise.resolve(values)
                }
            },
            onChanged: { addListener() {} }
        }
        console.log = () => {}
    })
    const script = require(path.join(dir, 'manifest.json')).content_scripts[0]
    for (const file of script.css ?? []) await page.addStyleTag({ path: path.join(dir, file) })
    for (const file of script.js) await page.addScriptTag({ path: path.join(dir, file) })
    return page.evaluate(async () => {
        window.dispatchEvent(new Event('load'))
        const tick = () => new Promise(resolve => requestAnimationFrame(resolve))
        await tick()
        await tick()
        const hidden = i => getComputedStyle(document.getElementById('v' + i)).display === 'none'
        if (!hidden(0) || !hidden(999)) throw Error('Initial filtering failed')
        for (let i = 0; i < 100; i++) {
            document.getElementById('v' + i).lastElementChild.replaceWith(
                Object.assign(document.createElement('div'), {
                    className: 'ytd-thumbnail-overlay-resume-playback-renderer',
                    style: 'width:5%'
                })
            )
            await tick()
        }
        await tick()
        if (hidden(0) || hidden(99) || !hidden(100)) throw Error('Local updates failed')
        return counts
    })
}

module.exports = { bar, card, measure }

if (require.main === module) {
    ;(async () => {
        const browser = await chromium.launch()
        try {
            console.log(await measure(await browser.newPage(), process.argv[2]))
        } finally {
            await browser.close()
        }
    })()
}
