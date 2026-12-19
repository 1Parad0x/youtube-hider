function percentage(width) {
    if (typeof width !== 'string' || !/^(?:\d+(?:\.\d+)?|\.\d+)%$/.test(width.trim())) return null
    const value = Number(width.trim().slice(0, -1))
    return value <= 100 ? value : null
}

function shouldHide(progress, { filterEnabled, progressPercentage }) {
    return filterEnabled && Number.isFinite(progress) && progress >= progressPercentage && progress <= 100
}

if (typeof module !== 'undefined') module.exports = { percentage, shouldHide }
