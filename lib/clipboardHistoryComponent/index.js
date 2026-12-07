'use strict'

/* global filterClips */

const LABEL_LENGTH = 100

const search = document.getElementById('search')
const list = document.getElementById('clipHistory')
const empty = document.getElementById('empty')

let clips = []
let shown = []
let selected = 0

function label (text) {
  return text.length > LABEL_LENGTH ? text.substring(0, LABEL_LENGTH) + '...' : text
}

function createItem (text, index) {
  const div = document.createElement('div')
  div.className = 'item'
  div.setAttribute('role', 'option')
  if (!text.trim()) div.classList.add('blank')
  div.textContent = label(text)
  div.title = text
  div.addEventListener('click', () => window.clipboardHistory.select(text))
  div.addEventListener('mousemove', () => highlight(index))
  return div
}

function highlight (index) {
  const items = list.children
  if (items.length === 0) return
  selected = Math.max(0, Math.min(index, items.length - 1))
  for (const item of items) {
    item.classList.remove('active')
    item.setAttribute('aria-selected', 'false')
  }
  items[selected].classList.add('active')
  items[selected].setAttribute('aria-selected', 'true')
}

function render () {
  shown = filterClips(clips, search.value)
  list.replaceChildren(...shown.map(createItem))
  empty.hidden = shown.length > 0
  empty.textContent = clips.length === 0 ? 'Nothing copied yet' : 'No clips match your search'
  highlight(0)
  list.scrollTop = 0
}

async function load () {
  clips = await window.clipboardHistory.list()
  render()
}

search.addEventListener('input', render)

document.addEventListener('keydown', (event) => {
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp':
      event.preventDefault()
      highlight(selected + (event.key === 'ArrowDown' ? 1 : -1))
      list.children[selected]?.scrollIntoView({ block: 'nearest' })
      break
    case 'Enter':
      if (shown[selected] !== undefined) window.clipboardHistory.select(shown[selected])
      break
    case 'Escape':
      window.close()
      break
  }
})

// The window is reused, so refresh the list each time it comes back.
window.addEventListener('focus', () => {
  search.focus()
  search.select()
  load()
})

load()
