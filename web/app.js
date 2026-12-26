function go(j) {
  if (!ready || failed) return
  i = j
  report()
  syncLedger()
  const views = { 0: home, 1: past, 2: plan, 4: optimizer, 5: weatherPage }
  const route = routes.find(([id]) => id === j)
  history.replaceState(null, '', '#' + route[2])
  byId('nav').innerHTML = routes
    .map(
      ([id, label]) =>
        '<button class="' + (id === j ? 'on' : '') + '" onclick="go(' + id + ')">' + label + '</button>',
    )
    .join('')
  byId('view').innerHTML = views[j]()
  if (j === 5) runWeather()
  if (j === 2) {
    if (buyMode) {
      focusTicker = 'Portfolio'
      windowDays = 0
      redrawBuys()
      renderLive()
    } else update()
  }
  scrollTo(0, 0)
}
boot()
