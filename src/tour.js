import './tour.css'

const step = (title, text, target) => ({title, text, target})

function jamSteps(c) {
  const pad = c.offline
    ? step('The room is offline', 'The live board cannot accept claims right now. Try the demo opens a local example you can explore without a connection to the room.', '.demo-link')
    : c.ownsPad
      ? step('Find your own beat', 'Your pad shows your name and sound. Change sound and Mute affect that pad for the whole room. Its number stays the same.', '.step.mine')
      : c.roomFull
        ? step('Join as a listener', 'All sixteen pads have players. Follow the names and sound labels to see their choices. You can listen without owning a pad.', '#board')
        : step('Choose one open pad', 'Look for OPEN and its number. Claiming it under your name is optional. Only its owner can change its sound or mute it.', '#board')
  return [
    step('One person, one beat', 'The sixteen numbered pads form a repeating loop. Each one is a place in time. A name means someone has claimed that place.', '#board'),
    pad,
    step(c.offline ? 'Keep exploring' : 'Listen on this device', c.offline
      ? 'The arrangement demo starts paused. You can follow its patterns by sight or turn on playback when you choose.'
      : 'Start the loop when you want sound. This controls only your device. Follow the names and mute labels to see edits from other players without listening.', c.offline ? '.demo-link' : '.transport'),
  ]
}

function studioSteps(c) {
  if (c.mode === 'loading' || c.mode === 'denied') {
    return [
      step(c.mode === 'loading' ? 'Opening a shared project' : 'This project is unavailable', c.mode === 'loading'
        ? 'This link points to a saved project. Your controls depend on the access granted to the identity in this browser.'
        : 'A project link alone does not grant access. The owner can invite the identity from the browser you will use.', '#project-gate'),
      step('Try the public demo', 'Open /demo/ without a project link to explore a local example. What you do there does not change a saved project.', '#project-gate'),
    ]
  }
  if (c.mode === 'saved') {
    const roleText = {
      owner: 'You own this project. In Projects & collaboration, grant a collaborator’s user ID editor or viewer access before sharing the project link.',
      editor: 'You can edit this project. Use Save changes to publish your draft to collaborators. Until then, edits stay in this tab.',
      viewer: 'You can inspect movements, track patterns and play the score. Editing this project is reserved for its owner and editors.',
    }
    return [
      step('Read the arrangement', 'Choose a movement, then a track and bar. Each numbered step tells you whether that pattern has a hit there.', '#work'),
      step('Follow a pattern', 'The same pattern can appear in several bars. An edit to that pattern changes each clip that uses it.', '.pads'),
      step('Your project access', roleText[c.role] || 'Projects & collaboration shows the role granted to this browser’s identity.', '#sharing'),
      ...(c.role==='owner' && c.sessionHosting ? [step('Invite listeners', 'Choose Host a session and enter your name. Start or reopen your gathering, then choose Invite people for a QR code and matching guest link. Sharing your private project URL does not invite listeners.', '#session-setup')] : []),
    ]
  }
  const choosePlayer = step('Choose an example player', 'Use the demo banner to see the example from someone else’s seat. These people belong to the example. Selecting one does not sign you in or change any project permissions.', '[data-tour-persona]')
  if (c.rehearsalAvailable && c.personaName) {
    const steps = [choosePlayer]
    let title = 'Your part', text, target = '#ens-note'
    if (c.personaRole === 'leader') {
      title = 'Assign a part'
      text = 'As the project leader, choose a musician, then give them either a single note or an instrument. Switching to their seat lets you see how that changes what they can do.'
      target = '#ens-assign'
    } else if (c.personaRole === 'listener') {
      title = 'Listen and inspect'
      text = 'As a listener, you can follow the score without applying edits. Inspect a note to read its instrument and location.'
    } else if (c.assignmentKind === 'note' || c.assignmentKind === 'instrument') {
      const part = c.assignmentLabel ? `Your part is ${c.assignmentLabel}. ` : ''
      text = part + (c.assignmentKind === 'note'
        ? 'Your assignment follows one note. Check its location and instrument to find it in this phrase.'
        : 'Your assignment covers one instrument. Choose a note on that track to see what changes you can make.')
    } else {
      text = 'This musician has no assigned part yet. The leader can give them a single note or an instrument. They can still follow what others play.'
    }
    steps.push(step(title, c.personaName + ': ' + text, target))
    if (c.personaRole === 'leader' || c.assignmentKind) {
      steps.push(step('Compare suggested changes', 'Read the proposed change and its reason. Compare bars plays the original and the alternative without changing the score. Apply suggestion changes this local rehearsal if your part allows it.', '#ens-candidates'))
    }
    steps.push(step('Listen to the phrase', 'Start the rehearsal transport if you want sound. You can also follow the score by reading its note names and exact positions. This example stays separate from saved projects.', '#ens-play'))
    return steps
  }
  const steps = [
    step('Read the arrangement', `This is ${c.seedTitle || 'a local example'}. Choose a movement, then a track and bar. The numbered steps show where the selected pattern plays.`, '#work'),
    step('Follow a pattern', 'The same pattern can appear in several bars. Changing one of its steps changes every clip linked to it. Use Undo to reverse an edit.', '.pads'),
  ]
  if (c.rehearsalAvailable) steps.push(choosePlayer)
  steps.push(step('Play when you want to', 'Play starts sound on this device. You can also read the movement, bar and step without sound. The example does not need to be saved to explore it.', '#play'))
  return steps
}

function stageSteps() {
  return [
    step('Set up the room', 'Soundcheck walks through the projector, two participant devices and the two demo routes. Each device controls its own sound.', 'main > section'),
    step('Follow the 90-second script', 'Each time cue gives the presenter a line and an action. At 55 seconds the story moves from the shared live jam to a local arrangement.', '#script'),
    step('Choose a participant card', 'Conductor cues playback. Downbeat and Backbeat each play one pad. Witness watches the names and mute state on another screen. Use Print stage sheet for a paper copy.', '.roles'),
  ]
}

function joinSteps(c) {
  if (c.state === 'roster' || c.state === 'closed') return [
    step(c.state === 'closed' ? 'The session has ended' : 'You have joined', 'This session recognizes the identity in this browser. Membership does not grant permission to edit the saved project.', '#join-title'),
    step('Read the joined roster', 'See each member’s display name and role. Refresh roster reads the list again; it does not show who is online or rejoin the session.', '#join-members'),
  ]
  if (c.state === 'preview' || c.state === 'joining') return [
    step('Read the invitation', 'Check the project title before choosing to join. Opening the preview by itself never adds your name to the roster.', '#join-title'),
    step('Choose a display name', 'Your name appears to the members of this session. Join as listener sends a request; the lead’s link must still be open when it arrives.', '#join-form'),
  ]
  if (c.state === 'disabled') return [
    step('Shared invitations are unavailable here', 'This site has not enabled shared sessions. Ask the lead for the address they are using.', '#join-title'),
    step('Explore the local demo', 'The local arrangement demo is a separate place to try the controls. It does not add anyone to a shared session.', 'footer a'),
  ]
  return [
    step('Check the session link', 'A QR code or full join link from the lead opens an invitation preview. A returning member can refresh this tab to see the joined roster.', '#join-title'),
    step('Check the next step', 'Read the message on this screen. If the invitation is unavailable, ask the lead for a fresh link. If the connection failed, try again when connected.', '#join-explanation'),
  ]
}

const guides = {jam:jamSteps, studio:studioSteps, stage:stageSteps, join:joinSteps}
const names = {jam:'Live jam', studio:'Arrangement studio', stage:'Stage sheet', join:'Session invitation'}
let sequence = 0

/** Context is read on open and refresh; the guide never calls a product action. */
export function installTour({route, mount, context = () => ({})}) {
  if (!guides[route] || !mount) throw new Error('A tour needs a known route and a launcher mount.')
  const key = 'beat-by-beat:tour:v1:' + route
  let seen = false
  try { seen = localStorage.getItem(key) === 'seen' } catch { /* Storage is optional. */ }
  const id = 'bb-tour-' + ++sequence
  mount.classList.add('bxb-tour-launch')
  mount.innerHTML = '<button type="button" data-tour-open aria-haspopup="dialog"></button><button type="button" data-tour-skip>Skip tour</button>'
  const open = mount.querySelector('[data-tour-open]'), skip = mount.querySelector('[data-tour-skip]')
  function paintLauncher() {
    open.textContent = seen ? 'Tour' : 'Take a tour'
    open.setAttribute('aria-label', seen ? 'Replay ' + names[route] + ' tour' : 'Take a tour of the ' + names[route].toLowerCase())
    skip.hidden = seen
  }
  function markSeen() {
    seen = true
    try { localStorage.setItem(key, 'seen') } catch { /* Replay works in this tab. */ }
    paintLauncher()
  }
  let dialog, items, index, marked, lastContext
  function unmark() { marked?.classList.remove('bxb-tour-target'); marked = null }
  function revealTarget() {
    if (!marked?.getClientRects().length || getComputedStyle(marked).position === 'sticky') return
    marked.scrollIntoView({behavior:'instant', block:'nearest', inline:'nearest'})
    const target = marked.getBoundingClientRect(), card = dialog.getBoundingClientRect()
    const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 8
    // A target can be "in view" while actually hidden by the tour card.
    if (target.left < card.right && target.right > card.left && target.bottom > card.top - 8 &&
        card.top - top >= 36 && target.top > top) {
      window.scrollBy({top:target.top - top, behavior:'instant'})
    }
  }
  function paintStep() {
    const item = items[index]
    unmark()
    marked = document.querySelector(item.target)
    if (marked?.getClientRects().length) {
      marked.classList.add('bxb-tour-target')
    }
    dialog.querySelector('[data-count]').textContent = 'Step ' + (index + 1) + ' of ' + items.length
    dialog.querySelector('h2').textContent = item.title
    dialog.querySelector('[data-copy]').textContent = item.text
    dialog.querySelector('[data-back]').disabled = index === 0
    dialog.querySelector('[data-next]').textContent = index === items.length - 1 ? 'Finish tour' : 'Next'
    if (dialog.open) revealTarget()
  }
  function getContext() { return (typeof context === 'function' ? context() : context) || {} }
  function refresh() {
    if (!dialog?.open) return
    const c = getContext(), next = JSON.stringify(c)
    if (next === lastContext) return
    const previous = items[index].title, prior = JSON.parse(lastContext)
    // If a role changes on a shared link, the old instructions cease to apply.
    // Keep a still-relevant step by name, otherwise show the new role's step.
    lastContext = next
    items = guides[route](c)
    const match = items.findIndex(s => s.title === previous)
    index = c.personaName && c.personaName !== prior.personaName ? 1 : match >= 0 ? match : 0
    paintStep()
  }
  open.addEventListener('click', () => {
    if (dialog) return
    markSeen()
    const c = getContext()
    items = guides[route](c); lastContext = JSON.stringify(c); index = 0
    dialog = document.createElement('dialog')
    dialog.className = 'bxb-tour-dialog'
    dialog.setAttribute('aria-labelledby', id + '-name')
    dialog.innerHTML = `<div class="bxb-tour-top"><b>${names[route]} / Tour</b><button type="button" data-exit>Exit tour</button></div>
      <div class="bxb-tour-step" aria-live="polite" aria-atomic="true"><p data-count id="${id}-count"></p><h2 id="${id}-name" tabindex="-1" aria-describedby="${id}-count ${id}-copy"></h2><p data-copy id="${id}-copy"></p></div>
      <div class="bxb-tour-actions"><button type="button" data-back>Back</button><button type="button" data-next>Next</button></div>`
    document.body.append(dialog)
    dialog.querySelector('[data-exit]').onclick = () => dialog.close()
    dialog.querySelector('[data-back]').onclick = () => { if (index > 0) { index--; paintStep(); if (index === 0) dialog.querySelector('[data-next]').focus() } }
    dialog.querySelector('[data-next]').onclick = () => {
      if (index === items.length - 1) dialog.close()
      else { index++; paintStep() }
    }
    dialog.addEventListener('close', () => {
      unmark(); dialog.remove(); dialog = null; open.focus()
    }, {once:true})
    paintStep()
    dialog.showModal()
    revealTarget()
    dialog.querySelector('h2').focus({preventScroll:true})
  })
  skip.addEventListener('click', () => { markSeen(); open.focus() })
  paintLauncher()
  return {refresh}
}
