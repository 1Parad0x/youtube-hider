const enabled = document.querySelector('#filterToggle')
const slider = document.querySelector('#threshold')
const controls = document.querySelector('fieldset')
const statusText = document.querySelector('[role=status]')
let saved

function label() {
    document.querySelector('output').value = slider.value + '%'
}

function render(value) {
    saved = value
    enabled.checked = value.filterEnabled
    slider.value = value.progressPercentage
    label()
    controls.disabled = false
}

async function save(value) {
    const focused = document.activeElement
    controls.disabled = true
    try {
        await chrome.storage.sync.set(value)
        render(value)
        statusText.textContent = 'Настройки сохранены'
    } catch {
        render(saved)
        statusText.textContent = 'Не удалось сохранить. Повторите попытку.'
    } finally {
        if (controls.contains(focused)) focused.focus()
    }
}

slider.addEventListener('input', label)
controls.addEventListener('change', () => save({
    filterEnabled: enabled.checked,
    progressPercentage: slider.valueAsNumber
}))
document.querySelector('#reset').onclick = () => save(preferences.defaults)
preferences.watch(render, () => {
    statusText.textContent = 'Не удалось прочитать настройки. Откройте окно ещё раз.'
})
