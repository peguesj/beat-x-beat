import './builder-role-picker.css'

const roles = {
  conductor: {name:'Conductor', seat:'Projector', line:'Lead the room and cue the loop.', cue:'Start the loop on the projector only. Cue each player in turn.', notice:'Point out the second name as it appears on the projector.', action:'Go to the transport'},
  downbeat: {name:'Downbeat', seat:'Pad 01', line:'Set the pulse with the kick.', cue:'On pad 01, check for KICK and leave it audible.', notice:'Listen for the first pulse that anchors each turn of the loop.', action:'Go to pad 01'},
  backbeat: {name:'Backbeat', seat:'Pad 05', line:'Bring the snare in and out.', cue:'Check for SNARE on pad 05. On cue, mute for one turn, then unmute.', notice:'Listen for the gap. Watch pad 05 switch to MUTED and back.', action:'Go to pad 05'},
  witness: {name:'Witness', seat:'Observer', line:'Spot what changes on the board.', cue:'Keep your device silent and watch for both players’ names.', notice:'Call out the snare muting and returning on your own screen, without refreshing.', action:'Watch the board'}
}
const slugs = Object.keys(roles)
const isPlayer = slug => slug === 'downbeat' || slug === 'backbeat'
const isRole = value => slugs.includes(value)
const eventDay = () => {
  const when = Date.now()
  // Local midnight through the next midnight in New York on December 10.
  return when >= Date.parse('2026-12-10T00:00:00-05:00') && when < Date.parse('2026-12-11T00:00:00-05:00')
}

export function installBuilderRoles({opener, onClaim, onEnter}) {
  const dialog = document.createElement('dialog')
  dialog.id = 'builder-role-dialog'
  dialog.setAttribute('aria-labelledby','stage-title')
  dialog.innerHTML = `
    <div class="stage-mast"><span class="stage-stamp">B/B</span><span>BUILDER DAY <b aria-hidden="true">/</b> NEW YORK CITY</span>
      <button type="button" id="stage-roles-close" aria-label="Close demo roles">Close <span aria-hidden="true">×</span></button></div>
    <div class="stage-body"><button id="stage-all-roles" type="button" hidden>← All four roles</button>
    <p class="stage-kicker" id="stage-kicker"></p><h2 id="stage-title" tabindex="-1"></h2>
    <p id="stage-intro" class="stage-intro"></p>
    <div id="stage-roster"><p id="stage-count" class="stage-count" role="status"></p>
      <div class="stage-grid">${slugs.map((slug,i) => {
        const role=roles[slug]
        return `<article class="stage-card" data-role-card="${slug}">
          <p class="stage-part"><span>0${i+1}</span> / ${role.seat}</p><h3>${role.name}</h3>
          <p class="stage-line">${role.line}</p>
          <img src="/builder-roles/${slug}.svg" width="148" height="148" alt="Scan to open the ${role.name} role">
          <p class="stage-badge" data-role-status></p>
          <a href="/?stage=${slug}" data-role-link="${slug}"></a>
        </article>`
      }).join('')}</div></div>
    <section id="stage-selection" hidden aria-label="Selected role">
      <p class="stage-observe"><strong>What to notice:</strong> <span id="stage-observe"></span></p>
      <div class="stage-callout"><b id="stage-selection-status" role="status"></b><p id="stage-detail"></p><a id="stage-local-demo" href="/demo/" hidden>Open the local rehearsal →</a></div>
      <form id="stage-claim-form" hidden><label for="stage-claim-name">Name for the room</label>
        <input type="text" id="stage-claim-name" maxlength="24" placeholder="Your name" required autocomplete="off">
        <button id="stage-claim-submit" type="submit"></button>
      </form><p id="stage-message" role="alert"></p>
      <button type="button" id="stage-role-enter" hidden></button>
    </section><p style="margin:16px 0 0;font:500 13px/1.5 system-ui,sans-serif"><a href="https://github.com/peguesj/beat-x-beat/blob/main/docs/builder-day-runbook.md" target="_blank" rel="noopener noreferrer">Stage guide on GitHub ↗</a> · <a href="https://github.com/peguesj/beat-x-beat" target="_blank" rel="noopener noreferrer">Project source ↗</a></p></div>`
  document.body.append(dialog)
  const el = selector => dialog.querySelector(selector)
  const cards = [...dialog.querySelectorAll('[data-role-card]')]
  const title = el('#stage-title'), form = el('#stage-claim-form'), nameInput = el('#stage-claim-name')
  const submit = el('#stage-claim-submit'), enter = el('#stage-role-enter'), back = el('#stage-all-roles')
  const message = el('#stage-message')
  let snapshot = {ready:false,status:'loading',roles:{},ownedBeat:false}
  let selected = null, pending = null, notice = '', focusAfterList = null

  function availability(slug) {
    if (!snapshot.ready || snapshot.status !== 'ready') return snapshot.status === 'offline' ? 'offline' : 'loading'
    if (snapshot.roles[slug]?.mine) return 'mine'
    if (snapshot.roles[slug]) return 'taken'
    if (isPlayer(slug) && snapshot.ownedBeat) return 'otherBeat'
    if (!isPlayer(slug) && (snapshot.roles.conductor?.mine || snapshot.roles.witness?.mine)) return 'otherSeat'
    return 'open'
  }
  function badge(slug, mode) {
    if (mode === 'mine') return 'Yours · ' + (snapshot.roles[slug]?.ownerName || 'this device')
    if (mode === 'taken') return 'Claimed · ' + (snapshot.roles[slug]?.ownerName || 'another participant')
    if (mode === 'loading') return 'Checking…'
    if (mode === 'offline') return 'Status unavailable'
    return 'Open'
  }
  function paint() {
    const r = roles[selected]
    title.textContent = r ? r.name : 'Choose your role.'
    el('#stage-kicker').textContent = r ? 'DEMO ROLE 0' + (slugs.indexOf(selected)+1) + ' / ' + r.seat.toUpperCase() : 'THE LIVE JAM / CASTING CALL'
    el('#stage-intro').textContent = r ? r.cue : 'Scan a code with your phone, or choose a role on this device.'
    el('#stage-roster').hidden = !!r
    el('#stage-selection').hidden = !r
    back.hidden = !r
    const count = slugs.filter(slug => snapshot.roles[slug]).length
    el('#stage-count').textContent = snapshot.status === 'offline' ? 'Room offline · claims unavailable' :
      !snapshot.ready || snapshot.status !== 'ready' ? 'Checking the live roster…' : count + ' of 4 roles claimed'
    cards.forEach(card => {
      const slug = card.dataset.roleCard, mode = availability(slug)
      card.dataset.state = mode
      card.querySelector('[data-role-status]').textContent = badge(slug,mode)
      const link = card.querySelector('a')
      const label = mode === 'mine' ? 'Open my role' : mode === 'open' ? 'Choose role' : 'View role'
      link.textContent = label + ' →'
      link.setAttribute('aria-label',label + ': ' + roles[slug].name)
    })
    if (!r) return
    const mode = availability(selected)
    el('#stage-selection-status').textContent = badge(selected,mode)
    el('#stage-observe').textContent = r.notice
    el('#stage-local-demo').hidden = mode !== 'offline'
    const details = {
      otherBeat: 'You already control a different pad. This room allows one beat per person.',
      otherSeat: 'You already hold another stage seat. Leave this one for a second person.',
      loading:'Checking who holds this role. No role has been claimed by opening this page.',
      offline:'Reconnect to claim. You can rehearse locally while you wait; local edits stay on this device.',
      taken:'Cue ' + (snapshot.roles[selected]?.ownerName || 'the person holding this part') + ' to demonstrate, or choose another role.',
      mine:isPlayer(selected) ? r.seat + ' is yours in the live room.' : 'This is your stage role. You can return to this card between cues.',
      open:isPlayer(selected) ? 'Claiming reserves ' + r.seat.toLowerCase() + ' under your name in the live room.' :
        'Claim this stage role under your name. It won’t take a beat pad.'
    }
    el('#stage-detail').textContent = details[mode]
    form.hidden = mode !== 'open'
    nameInput.disabled = !!pending
    submit.disabled = !!pending
    submit.textContent = pending ? 'Claiming…' : 'Claim ' + r.name
    enter.hidden = mode !== 'mine' || !!pending
    enter.textContent = r.action + ' →'
    message.textContent = notice
  }

  function select(slug, focus = true) {
    selected = isRole(slug) ? slug : null
    notice = ''; nameInput.value = ''
    paint()
    if (focus) { dialog.scrollTop = 0; title.focus({preventScroll:true}) }
  }
  function open(slug) {
    focusAfterList = null
    select(slug, false)
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    title.focus({preventScroll:true})
  }
  opener.addEventListener('click', () => open())
  function dismiss(enteredRole) {
    dialog.close()
    // The native close event is queued for a later frame. Restore focus in
    // the dismissal itself so the next keystroke already targets the opener.
    opener.focus({preventScroll:true})
    if (enteredRole) onEnter(enteredRole)
    else if (deepLink === 'roles' && window.parent !== window) window.parent.postMessage('bxb:close-public-stage',location.origin)
  }
  el('#stage-roles-close').addEventListener('click', () => dismiss())
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss() })
  cards.forEach(card => {
    card.querySelector('a').addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault(); focusAfterList = card.querySelector('a'); select(card.dataset.roleCard)
    })
  })
  back.addEventListener('click', () => { select(null); (focusAfterList || cards[0].querySelector('a')).focus() })
  enter.addEventListener('click', () => {
    if (availability(selected) !== 'mine' || pending) return
    dismiss(selected)
  })
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const slug = selected, name = nameInput.value.trim()
    if (pending || !slug || availability(slug) !== 'open') return
    if (!name) { notice = 'Enter your name to claim this role.'; paint(); nameInput.focus(); return }
    notice = ''; pending = slug; paint()
    try {
      const result = await onClaim(slug, name)
      if (selected === slug) notice = result?.warning || ''
    } catch (error) {
      if (selected === slug) notice = error?.message || 'Couldn’t claim this role. Check the roster and try again.'
    } finally {
      pending = null; paint()
      if (dialog.open && selected === slug && !enter.hidden) enter.focus()
    }
  })
  const deepLink = new URLSearchParams(location.search).get('stage')
  paint()
  if (deepLink === 'roles' || isRole(deepLink) || eventDay()) open(deepLink)
  return {open, update(next) {
    const focused = document.activeElement
    snapshot = {...snapshot, ...next, roles:next.roles || {}}
    paint()
    if (dialog.open && selected && (form.contains(focused) && form.hidden || focused === enter && enter.hidden)) {
      title.focus({preventScroll:true})
    }
  }}
}
