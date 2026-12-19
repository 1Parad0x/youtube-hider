(() => {
    const cards = 'ytd-rich-item-renderer, ytd-compact-video-renderer'
    const indicator = '.ytd-thumbnail-overlay-resume-playback-renderer'
    const marker = 'data-yt-hider-hidden'
    const pending = new Set()
    const previous = new WeakMap()
    let settings = preferences.defaults
    let frame

    function readProgress(card) {
        const bar = card.querySelector(indicator)
        if (!bar || bar.closest(cards) !== card) {
            previous.delete(card)
            return null
        }
        const href = card.querySelector('a[href*="watch?v="]')?.getAttribute('href')
        const videoId = href?.match(/[?&]v=([^&#]+)/)?.[1]
        const width = bar.style.width
        const old = previous.get(card)
        // A recycled card can briefly carry the previous video's progress.
        const stale = old?.bar === bar && old.width === width && (old.stale || (old.videoId && old.videoId !== videoId))
        previous.set(card, { bar, videoId, width, stale })
        return stale ? null : percentage(width)
    }

    function update(card) {
        const hide = !card.querySelector('video, #movie_player, ytd-player') &&
            shouldHide(readProgress(card), settings)
        card.toggleAttribute(marker, hide)
    }

    function flush() {
        frame = undefined
        for (const card of pending) {
            if (card.isConnected) update(card)
        }
        pending.clear()
    }

    function collect(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return
        if (node.matches(cards)) pending.add(node)
        if (node.firstElementChild) node.querySelectorAll(cards).forEach(card => pending.add(card))
    }

    const observer = new MutationObserver(records => {
        for (const record of records) {
            const card = record.target.closest?.(cards)
            if (card) pending.add(card)
            record.addedNodes.forEach(collect)
        }
        if (pending.size && frame === undefined) frame = requestAnimationFrame(flush)
    })

    function refresh(next) {
        settings = next
        document.querySelectorAll(cards).forEach(update)
    }

    observer.observe(document.documentElement, {
        subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'href', 'class']
    })
    document.addEventListener('yt-navigate-finish', () => refresh(settings))
    preferences.watch(refresh, () => refresh(preferences.defaults))
})()
