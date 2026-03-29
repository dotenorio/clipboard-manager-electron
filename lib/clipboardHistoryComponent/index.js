const ipcRenderer = window.require('electron').ipcRenderer

function sortClips (clips) {
  return clips.sort((a, b) => {
    if (a.pinned && !b.pinned) return -1
    if (!a.pinned && b.pinned) return 1
    return 0
  })
}

function renderClips (clips) {
  var clipDiv = document.getElementById('clipHistory')
  clipDiv.innerHTML = ''
  
  var docFrag = document.createDocumentFragment()
  var sortedClips = sortClips(clips)
  
  for (var i = sortedClips.length - 1; i >= 0; i--) {
    docFrag.appendChild(createDiv(sortedClips[i].text, sortedClips[i].label, i, sortedClips[i].pinned))
  }
  clipDiv.appendChild(docFrag)
}

function createDiv (text, label, index, pinned) {
  var div = document.createElement('div')
  div.id = 'clip_' + index
  div.className = 'item' + (pinned ? ' pinned' : '')
  div.nodeValue = text
  if(!text.trim()){
    div.style.height = "15px";
  }
  div.onclick = function (e) {
    if (!e.target.classList.contains('star-btn')) {
      ipcRenderer.invoke('setClipboard', text)
    }
  }
  
  var starBtn = document.createElement('span')
  starBtn.className = 'star-btn' + (pinned ? ' pinned' : '')
  starBtn.innerHTML = pinned ? '★' : '☆'
  starBtn.title = pinned ? '取消置顶' : '置顶'
  starBtn.onclick = function (e) {
    e.stopPropagation()
    ipcRenderer.invoke('togglePin', text).then((result) => {
      renderClips(result.copied)
    })
  }
  div.appendChild(starBtn)
  
  var textSpan = document.createElement('span')
  textSpan.className = 'item-text'
  textSpan.appendChild(document.createTextNode(label))
  div.appendChild(textSpan)
  
  return div
}

window.onload = function () {
  ipcRenderer.on('clipboardContents', (event, message) => {
    renderClips(message.copied)
  })
}
