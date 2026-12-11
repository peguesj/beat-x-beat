// Some static hosts serve the root fallback for a directory without its slash.
if (['/demo','/builder-day','/join'].includes(location.pathname)) {
  location.replace(location.pathname+'/'+location.search+location.hash)
} else {
  import('./main.js')
}
