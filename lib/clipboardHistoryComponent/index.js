'use strict'

/* global highlight */

// Long clips are cut before rendering; CSS then clamps them to two lines.
const PREVIEW_LENGTH = 300

const search = document.getElementById('search')
const list = document.getElementById('clipHistory')
const empty = document.getElementById('empty')
const count = document.getElementById('count')
const more = document.getElementById('more')
const enterHint = document.getElementById('enterHint')
const shiftEnterHint = document.getElementById('shiftEnterHint')

const format = (n) => n.toLocaleString('en-US')

let shown = []
let selected = 0
let searchId = 0

function describe (text) {
  const lines = text.split('\n').length
  if (lines > 1) return `${lines} lines`
  if (text.length > 80) return `${text.length} chars`
  return ''
}

function createItem ({ text, position }, index) {
  const item = document.createElement('div')
  item.className = 'item'
  item.setAttribute('role', 'option')
  item.title = text.length > PREVIEW_LENGTH ? text.substring(0, 1000) : text

  // Ctrl+Shift+0..9 copy the ten newest clips: show which key goes with each.
  const key = document.createElement('span')
  key.className = 'key'
  if (position !== null) {
    key.textContent = String(position)
    key.title = `Ctrl+Shift+${position}`
  }

  const body = document.createElement('span')
  body.className = 'text'
  const preview = text.length > PREVIEW_LENGTH ? text.substring(0, PREVIEW_LENGTH) + '…' : text
  if (!preview.trim()) {
    body.classList.add('blank')
    body.textContent = '(whitespace)'
  } else {
    for (const part of highlight(preview, search.value)) {
      if (part.match) {
        const mark = document.createElement('mark')
        mark.textContent = part.text
        body.appendChild(mark)
      } else {
        body.appendChild(document.createTextNode(part.text))
      }
    }
  }

  const meta = document.createElement('span')
  meta.className = 'meta'
  meta.textContent = describe(text)

  item.append(key, body, meta)
  item.addEventListener('click', (event) => window.clipboardHistory.select(text, { paste: !event.shiftKey }))
  item.addEventListener('mousemove', () => { if (selected !== index) setSelected(index) })
  return item
}

function setSelected (index, scroll = false) {
  const items = list.children
  if (items.length === 0) return
  items[selected]?.classList.remove('active')
  items[selected]?.setAttribute('aria-selected', 'false')
  selected = Math.max(0, Math.min(index, items.length - 1))
  items[selected].classList.add('active')
  items[selected].setAttribute('aria-selected', 'true')
  if (scroll) items[selected].scrollIntoView({ block: 'nearest' })
}

function render ({ items, matched, total, paste }) {
  shown = items
  // With pasting on, Enter pastes into the previous application and
  // Shift+Enter only copies; otherwise Enter copies.
  enterHint.lastChild.textContent = paste ? ' paste' : ' copy'
  shiftEnterHint.hidden = !paste
  list.replaceChildren(...items.map(createItem))
  list.hidden = items.length === 0
  empty.hidden = items.length > 0
  empty.querySelector('p').textContent = total === 0
    ? 'Nothing copied yet'
    : 'No clips match your search'
  count.textContent = search.value.trim() ? `${format(matched)} of ${format(total)}` : format(total)
  more.hidden = matched <= items.length
  more.textContent = `Showing the newest ${format(items.length)} of ${format(matched)}. Type more to narrow it down.`
  selected = 0
  setSelected(0)
  list.scrollTop = 0
}

// Searches run in the main process; only the latest answer is drawn.
async function load () {
  const id = ++searchId
  const result = await window.clipboardHistory.search(search.value)
  if (id === searchId) render(result)
}

let debounce = null
search.addEventListener('input', () => {
  clearTimeout(debounce)
  debounce = setTimeout(load, 60)
})

document.addEventListener('keydown', (event) => {
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp':
      event.preventDefault()
      setSelected(selected + (event.key === 'ArrowDown' ? 1 : -1), true)
      break
    case 'PageDown':
    case 'PageUp':
      event.preventDefault()
      setSelected(selected + (event.key === 'PageDown' ? 5 : -5), true)
      break
    case 'Enter':
      if (shown[selected] !== undefined) {
        window.clipboardHistory.select(shown[selected].text, { paste: !event.shiftKey })
      }
      break
    case 'Escape':
      // First Esc clears the search, the next one closes the window.
      if (search.value) {
        search.value = ''
        load()
      } else {
        window.clipboardHistory.close()
      }
      break
  }
})

load()
