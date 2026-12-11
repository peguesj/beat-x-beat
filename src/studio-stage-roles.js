// Keep the draft in this tab. The embedded public jam runs its normal,
// owner-checked stage picker; opening it never reserves a place.
export function installStudioStageRoles() {
  const banner = document.querySelector('#cast-banner')
  if (!banner || document.querySelector('#studio-stage-roles-open')) return
  const opener = document.createElement('button')
  opener.id = 'studio-stage-roles-open'
  opener.type = 'button'
  opener.textContent = 'Claim demo role'
  opener.setAttribute('aria-haspopup','dialog')
  banner.append(opener) // This entire banner is hidden for saved/private projects.
  const dialog = document.createElement('dialog')
  dialog.id = 'studio-stage-dialog'
  dialog.setAttribute('aria-labelledby','studio-stage-heading')
  dialog.style.cssText = 'width:min(1050px,96vw);max-width:96vw;height:min(900px,94dvh);max-height:94dvh;padding:0;border:2px solid #191a17;background:#f5f1e8;color:#191a17'
  dialog.innerHTML = `<div style="display:flex;flex-direction:column;height:100%">
    <div style="padding:8px 14px;border-bottom:1px solid currentColor">
      <button type="button" id="studio-stage-close" style="float:right">Close stage</button>
      <strong id="studio-stage-heading">Public stage roles</strong>
      <p style="font-size:.85rem;margin:.2rem 0">Claim a part in the live jam. The example player in this studio stays the same.</p>
      <a href="/?stage=roles" target="_blank" rel="noopener noreferrer">Open in a new tab ↗</a> ·
      <a href="https://github.com/peguesj/beat-x-beat/blob/main/docs/builder-day-runbook.md" target="_blank" rel="noopener noreferrer">Stage guide on GitHub ↗</a>
    </div><div data-stage-frame style="flex:1;min-height:0"></div></div>`
  document.body.append(dialog)
  const close = dialog.querySelector('#studio-stage-close')
  let frame
  function dismiss() {
    if (!dialog.open) return
    dialog.close()
    frame?.remove()
    frame = null
    opener.focus({preventScroll:true})
  }
  opener.addEventListener('click', () => {
    if (banner.hidden || new URLSearchParams(location.search).has('project') || dialog.open) return
    frame = document.createElement('iframe')
    frame.title = 'Public role picker and live room'
    frame.style.cssText = 'width:100%;height:100%;display:block;border:0'
    frame.src = '/?stage=roles'
    dialog.querySelector('[data-stage-frame]').append(frame)
    dialog.showModal()
    close.focus()
  })
  close.addEventListener('click', dismiss)
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss() })
  window.addEventListener('message', event => {
    if (frame && event.origin === location.origin && event.source === frame.contentWindow &&
      event.data === 'bxb:close-public-stage') dismiss()
  })
}
