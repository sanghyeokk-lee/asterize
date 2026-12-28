document.getElementById('open').addEventListener('click', async () => {
  const { id: windowId } = await chrome.windows.getCurrent();
  chrome.sidePanel.open({ windowId });
});
