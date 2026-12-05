const dot = document.getElementById('dot')
const statusText = document.getElementById('statusText')
const portInput = document.getElementById('portInput')
const reconnectBtn = document.getElementById('reconnectBtn')
const testCursorBtn = document.getElementById('testCursorBtn')

function refreshStatus() {
  chrome.runtime.sendMessage({ type: 'popup_status' }, (res) => {
    if (chrome.runtime.lastError || !res) {
      dot.classList.remove('ok')
      statusText.textContent = 'Waiting'
      return
    }
    portInput.value = String(res.port || 47621)
    if (res.connected) {
      dot.classList.add('ok')
      statusText.textContent = 'Connected'
    } else {
      dot.classList.remove('ok')
      statusText.textContent = 'Waiting'
    }
  })
}

reconnectBtn.addEventListener('click', async () => {
  const port = Number(portInput.value) || 47621
  await chrome.storage.local.set({ vshuBridgePort: port })
  chrome.runtime.sendMessage({ type: 'popup_reconnect' }, () => {
    setTimeout(refreshStatus, 400)
  })
})

testCursorBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'popup_test_cursor' })
})

refreshStatus()
