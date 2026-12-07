'use strict'

window.about.getInfo().then(({ name, version, repository }) => {
  document.getElementById('name').textContent = name
  document.getElementById('version').textContent = version
  document.getElementById('repo').href = repository
})
