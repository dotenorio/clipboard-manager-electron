'use strict'

const LABEL_LENGTH = 100

function label (text) {
  return text.length > LABEL_LENGTH ? text.substring(0, LABEL_LENGTH) + '...' : text
}

function createItem (text) {
  const div = document.createElement('div')
  div.className = 'item'
  if (!text.trim()) div.classList.add('blank')
  div.textContent = label(text)
  div.title = text
  div.addEventListener('click', () => window.clipboardHistory.select(text))
  return div
}

async function render () {
  const clips = await window.clipboardHistory.list()
  const container = document.getElementById('clipHistory')
  container.replaceChildren(...clips.map(createItem))
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') window.close()
})

render()
