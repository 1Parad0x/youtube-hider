const preferences = (() => {
    const defaults = { filterEnabled: false, progressPercentage: 10 }
    const keys = ['filterEnabled', 'progressPercentage', 'viewPercentage']

    function threshold(value) {
        if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value)
        return Number.isInteger(value) && value >= 1 && value <= 100 ? value : undefined
    }

    function normalize(values) {
        return {
            filterEnabled: values.filterEnabled === true,
            progressPercentage: threshold(values.progressPercentage) ??
                threshold(values.viewPercentage) ?? defaults.progressPercentage
        }
    }

    // Subscribe before reading so a change during startup takes precedence.
    async function watch(render, fail) {
        let cache = {}
        let ready = false
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area !== 'sync') return
            let changed = false
            for (const key of keys) {
                if (Object.hasOwn(changes, key)) {
                    cache[key] = changes[key].newValue
                    changed = true
                }
            }
            if (ready && changed) render(normalize(cache))
        })
        try {
            const saved = await chrome.storage.sync.get(keys)
            cache = { ...saved, ...cache }
        } catch {
            ready = true
            return fail()
        }
        ready = true
        render(normalize(cache))
    }

    return { defaults, normalize, watch }
})()

if (typeof module !== 'undefined') module.exports = preferences
