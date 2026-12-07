'use strict'

window.about.getVersion().then((version) => {
  document.getElementById('version').textContent = version
})
